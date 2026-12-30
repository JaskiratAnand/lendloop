import { DAY, RateLimiter } from "@convex-dev/rate-limiter";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { getReservations, noteToolIsBack, withPickup } from "./lib/bookings";
import { getToday } from "./lib/dates";
import { adminQuery, appError, userMutation, userQuery } from "./lib/functions";
import {
  blocksDates,
  canPerform,
  findDateProblem,
  isOpen,
  LOAN_STATUSES,
  type LoanAction,
  type Party,
} from "./lib/loanRules";
import { publicName } from "./lib/text";
import { enqueueNotification, supersedeOutdated } from "./notifications";

// Every request emails a neighbor, so nobody gets to send an unlimited number,
// not even by cancelling and asking again.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  borrowRequests: { kind: "token bucket", rate: 10, period: DAY },
});

const MAX_OPEN_LOANS = 200;
const MAX_PAST_LOANS = 50;

type Loan = Doc<"loans">;

/** Who hears about each status change. The person who acted already knows. */
export async function setLoanStatus(
  ctx: MutationCtx,
  loan: Loan,
  status: Exclude<Loan["status"], "requested">,
  actor: Party = "lender",
) {
  await ctx.db.patch("loans", loan._id, { status });
  if (loan.status === "approved") await noteToolIsBack(ctx, loan, getToday());
  // What has not gone out yet describes the old status, so it never should.
  await supersedeOutdated(ctx, loan._id);

  const kind = {
    approved: "request_approved",
    declined: "request_declined",
    cancelled: "request_cancelled",
    returned: "loan_returned",
  } as const;
  await enqueueNotification(ctx, {
    loanId: loan._id,
    recipientId: actor === "lender" ? loan.borrowerId : loan.lenderId,
    kind: kind[status],
  });
}

/**
 * Loads a loan and checks both rules at once: the caller is a party to it, and
 * that party may take this action in the loan's current state.
 */
async function getLoanForAction(
  ctx: MutationCtx,
  user: Doc<"users">,
  loanId: Id<"loans">,
  action: LoanAction,
): Promise<{ loan: Loan; party: Party }> {
  const loan = await ctx.db.get("loans", loanId);
  const today = getToday();
  const party: Party | null =
    loan?.lenderId === user._id
      ? "lender"
      : loan?.borrowerId === user._id
        ? "borrower"
        : null;
  // Same answer for "missing" and "not yours", so IDs cannot be probed.
  if (!loan || !party) throw appError("NOT_FOUND", "Request not found.");
  if (!canPerform(action, party, await withPickup(ctx, loan), today)) {
    throw appError(
      "CONFLICT",
      "That is not possible for this request anymore.",
    );
  }
  return { loan, party };
}

async function getPendingRequests(ctx: QueryCtx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status_and_start_date", (q) =>
      q.eq("toolId", toolId).eq("status", "requested"),
    )
    .collect();
}

/** The dates to block come from the same place as the ones the wall shows. */
async function requireFree(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  dates: { startDate: string; endDate: string },
  today: string,
) {
  const reservations = await getReservations(ctx, toolId);
  if (reservations.some((loan) => blocksDates(loan, dates, today))) {
    throw appError("CONFLICT", "The tool is already booked on those dates.");
  }
}

export const request = userMutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const today = getToday();
    const dates = { startDate, endDate };

    const problem = findDateProblem(dates, today);
    if (problem) throw appError("INVALID", problem);

    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.status === "removed") {
      throw appError("NOT_FOUND", "That tool is no longer listed.");
    }
    if (tool.ownerId === ctx.user._id) {
      throw appError("INVALID", "This is your own tool.");
    }

    await requireFree(ctx, toolId, dates, today);

    const pending = await getPendingRequests(ctx, toolId);
    if (pending.some((loan) => loan.borrowerId === ctx.user._id)) {
      throw appError(
        "CONFLICT",
        "You already have an open request for this tool.",
      );
    }

    const { ok } = await rateLimiter.limit(ctx, "borrowRequests", {
      key: ctx.user._id,
    });
    if (!ok) {
      throw appError(
        "CONFLICT",
        "You have sent a lot of requests today. Please try again later.",
      );
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      lenderId: tool.ownerId,
      borrowerId: ctx.user._id,
      ...dates,
      status: "requested",
    });
    await enqueueNotification(ctx, {
      loanId,
      recipientId: tool.ownerId,
      kind: "request_created",
    });
    return loanId;
  },
});

export const approve = userMutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await getLoanForAction(ctx, ctx.user, loanId, "approve");
    const today = getToday();
    await requireFree(ctx, loan.toolId, loan, today);
    await setLoanStatus(ctx, loan, "approved");

    // Competing requests can no longer be granted, so tell those borrowers now.
    const pending = await getPendingRequests(ctx, loan.toolId);
    for (const other of pending) {
      if (blocksDates(loan, other, today)) {
        await setLoanStatus(ctx, other, "declined");
      }
    }
    return null;
  },
});

export const decline = userMutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await getLoanForAction(ctx, ctx.user, loanId, "decline");
    await setLoanStatus(ctx, loan, "declined");
    return null;
  },
});

export const cancel = userMutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan, party } = await getLoanForAction(
      ctx,
      ctx.user,
      loanId,
      "cancel",
    );
    await setLoanStatus(ctx, loan, "cancelled", party);
    return null;
  },
});

export const markReturned = userMutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await getLoanForAction(
      ctx,
      ctx.user,
      loanId,
      "markReturned",
    );
    await setLoanStatus(ctx, loan, "returned");
    return null;
  },
});

/** Automation history for a loan, without error details or addresses. */
async function getActivity(ctx: QueryCtx, loan: Loan) {
  const notifications = await ctx.db
    .query("notifications")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .order("desc")
    .take(5);
  return notifications.map((notification) => ({
    _id: notification._id,
    kind: notification.kind,
    status: notification.status,
    recipient:
      notification.recipientId === loan.lenderId
        ? ("lender" as const)
        : ("borrower" as const),
    at: notification.sentAt ?? notification._creationTime,
  }));
}

async function describeLoan(ctx: QueryCtx, loan: Loan) {
  const tool = await ctx.db.get("tools", loan.toolId);
  return {
    _id: loan._id,
    _creationTime: loan._creationTime,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Deleted tool",
    category: tool?.category ?? ("other" as const),
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    pickup: (await withPickup(ctx, loan)).pickup,
    activity: await getActivity(ctx, loan),
  };
}

async function describeLoanFor(ctx: QueryCtx, loan: Loan, party: Party) {
  const otherId = party === "lender" ? loan.borrowerId : loan.lenderId;
  const other = await ctx.db.get("users", otherId);
  return {
    ...(await describeLoan(ctx, loan)),
    otherParty: {
      name: other ? publicName(other.name) : "Former member",
      isTrustedLender: party === "borrower" && (other?.trustedLender ?? false),
      // Contact details unlock on approval and lock again after the return.
      email: loan.status === "approved" ? (other?.email ?? null) : null,
    },
  };
}

/**
 * Reads each status on its own, so a long history cannot crowd out open loans.
 * Those start with the oldest, because a late loan must never be left out.
 */
async function listLoansOf(ctx: QueryCtx, user: Doc<"users">, party: Party) {
  const loans = await Promise.all(
    LOAN_STATUSES.map((status) => {
      const all = ctx.db.query("loans");
      const own =
        party === "lender"
          ? all.withIndex("by_lender_and_status", (q) =>
              q.eq("lenderId", user._id).eq("status", status),
            )
          : all.withIndex("by_borrower_and_status", (q) =>
              q.eq("borrowerId", user._id).eq("status", status),
            );
      return isOpen({ status })
        ? own.order("asc").take(MAX_OPEN_LOANS)
        : own.order("desc").take(MAX_PAST_LOANS);
    }),
  );
  return await Promise.all(
    loans.flat().map((loan) => describeLoanFor(ctx, loan, party)),
  );
}

/** "My requests": tools I asked to borrow. */
export const listMine = userQuery({
  args: {},
  handler: async (ctx) => await listLoansOf(ctx, ctx.user, "borrower"),
});

/** "Incoming requests": what others asked to borrow from me. */
export const listIncoming = userQuery({
  args: {},
  handler: async (ctx) => await listLoansOf(ctx, ctx.user, "lender"),
});

/** Newest first, a page at a time, so an admin can get to every loan. */
export const listAll = adminQuery({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const loans = await ctx.db
      .query("loans")
      .order("desc")
      .paginate(paginationOpts);
    const page = await Promise.all(
      loans.page.map(async (loan) => {
        const [lender, borrower] = await Promise.all([
          ctx.db.get("users", loan.lenderId),
          ctx.db.get("users", loan.borrowerId),
        ]);
        return {
          ...(await describeLoan(ctx, loan)),
          lenderName: lender ? publicName(lender.name) : "Former member",
          borrowerName: borrower ? publicName(borrower.name) : "Former member",
        };
      }),
    );
    return { ...loans, page };
  },
});
