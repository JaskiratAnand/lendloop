import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type QueryCtx,
} from "./_generated/server";
import { withPickup } from "./lib/bookings";
import { daysBetween, getToday } from "./lib/dates";
import { isOverdue } from "./lib/loanRules";
import { firstName } from "./lib/text";
import {
  claimNotification,
  findByDedupeKey,
  type ClaimResult,
} from "./notifications";

const MAX_REMINDERS_PER_RUN = 500;

/** One reminder per loan per day, however often the workflow runs. */
const reminderKey = (loanId: Id<"loans">, today: string) =>
  `${loanId}:overdue_reminder:${today}`;

async function wasRemindedToday(
  ctx: QueryCtx,
  loanId: Id<"loans">,
  today: string,
) {
  const reminder = await ctx.db
    .query("notifications")
    .withIndex("by_dedupe_key", (q) =>
      q.eq("dedupeKey", reminderKey(loanId, today)),
    )
    .unique();
  return reminder?.status === "sent";
}

/**
 * Overdue loans that still need today's reminder, longest overdue first. The
 * index finds every loan past its end date. Not all are overdue: someone who
 * could not get the tool has nothing to bring back.
 */
export const listDue = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const pastEndDate = ctx.db
      .query("loans")
      .withIndex("by_status_and_end_date", (q) =>
        q.eq("status", "approved").lt("endDate", today),
      );

    const due = [];
    for await (const loan of pastEndDate) {
      if (await wasRemindedToday(ctx, loan._id, today)) continue;
      if (!isOverdue(await withPickup(ctx, loan), today)) continue;
      const borrower = await ctx.db.get("users", loan.borrowerId);
      const tool = await ctx.db.get("tools", loan.toolId);
      if (!borrower || !tool) continue;
      due.push({
        loanId: loan._id,
        recipient: {
          email: borrower.email,
          firstName: firstName(borrower.name),
        },
        toolName: tool.name,
        dueDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
      });
      if (due.length === MAX_REMINDERS_PER_RUN) break;
    }
    return due;
  },
});

/**
 * Reserves today's reminder for one n8n run. Re-checks the loan, because the
 * tool may have come back since the list was fetched.
 */
export const claim = internalMutation({
  args: { loanId: v.string(), runId: v.string() },
  handler: async (ctx, args): Promise<ClaimResult> => {
    const today = getToday();
    const loanId = ctx.db.normalizeId("loans", args.loanId);
    const loan = loanId && (await ctx.db.get("loans", loanId));
    if (!loan) return { claimed: false, reason: "unknown" };
    if (!isOverdue(await withPickup(ctx, loan), today)) {
      return { claimed: false, reason: "not_overdue" };
    }

    const dedupeKey = reminderKey(loan._id, today);
    let reminder = await findByDedupeKey(ctx, dedupeKey);
    if (!reminder) {
      const id = await ctx.db.insert("notifications", {
        loanId: loan._id,
        recipientId: loan.borrowerId,
        kind: "overdue_reminder",
        dedupeKey,
        status: "queued",
        attempts: 1,
      });
      reminder = (await ctx.db.get("notifications", id))!;
    }
    return await claimNotification(ctx, reminder, args.runId);
  },
});
