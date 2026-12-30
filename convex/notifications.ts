/**
 * The outbox behind every email.
 *
 * A row is written in the same transaction as the status change it describes,
 * so a notification can never be lost between the two. From there:
 *
 *   queued --claim by n8n--> sending --email sent--> sent
 *     ^                         |
 *     +---- n8n reports failure or its lease expires ----+   (after 5 attempts: failed)
 *
 * Each email announces a status of the loan. Once the loan has moved on, what
 * was not sent yet becomes "superseded", or a late retry would bring old news.
 */
import { v, type Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  env,
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { appError, adminMutation } from "./lib/functions";
import type { LoanStatus } from "./lib/loanRules";
import { sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "./lib/signature";
import { firstName, publicName, sanitizeError } from "./lib/text";
import type { notificationKindValidator } from "./schema";

const MINUTE_MS = 60 * 1000;

/** How long to wait for confirmation after each attempt before the next one. */
const RETRY_DELAYS_MS = [1, 5, 15, 60, 60].map(
  (minutes) => minutes * MINUTE_MS,
);
export const MAX_ATTEMPTS = RETRY_DELAYS_MS.length;

/** Longer than n8n needs to send one email, including its own retries. */
export const CLAIM_LEASE_MS = 10 * MINUTE_MS;

const WEBHOOK_TIMEOUT_MS = 10 * 1000;

type NotificationKind = Infer<typeof notificationKindValidator>;

/** The email is only true while the loan has this status. */
const ANNOUNCED_STATUS: Record<NotificationKind, LoanStatus> = {
  request_created: "requested",
  request_approved: "approved",
  request_declined: "declined",
  request_cancelled: "cancelled",
  loan_returned: "returned",
  // Being approved is not enough for this one: see reminders.ts for the rest.
  overdue_reminder: "approved",
};

async function isOutdated(ctx: QueryCtx, notification: Doc<"notifications">) {
  const loan = await ctx.db.get("loans", notification.loanId);
  return loan?.status !== ANNOUNCED_STATUS[notification.kind];
}

/**
 * Call it when a loan changes status. Leaves alone what n8n is sending right
 * now: that email may already be out, so its result decides.
 */
export async function supersedeOutdated(ctx: MutationCtx, loanId: Id<"loans">) {
  for (const status of ["queued", "failed"] as const) {
    const undelivered = await getByStatus(ctx, loanId, status);
    for (const { _id } of undelivered) {
      await ctx.db.patch("notifications", _id, { status: "superseded" });
    }
  }
}

/** One reminder a day, so the newest result settles the failures before it. */
async function supersedeOlderReminders(
  ctx: MutationCtx,
  reminder: Doc<"notifications">,
) {
  const failed = await getByStatus(ctx, reminder.loanId, "failed");
  for (const { _id, kind } of failed) {
    if (kind === "overdue_reminder" && _id !== reminder._id) {
      await ctx.db.patch("notifications", _id, { status: "superseded" });
    }
  }
}

async function getByStatus(
  ctx: QueryCtx,
  loanId: Id<"loans">,
  status: Doc<"notifications">["status"],
) {
  return await ctx.db
    .query("notifications")
    .withIndex("by_loan_and_status", (q) =>
      q.eq("loanId", loanId).eq("status", status),
    )
    .collect();
}

export async function enqueueNotification(
  ctx: MutationCtx,
  fields: {
    loanId: Id<"loans">;
    recipientId: Id<"users">;
    kind: Exclude<NotificationKind, "overdue_reminder">;
  },
) {
  // A loan passes through each status once, so this key is naturally unique.
  const dedupeKey = `${fields.loanId}:${fields.kind}`;
  const existing = await findByDedupeKey(ctx, dedupeKey);
  if (existing) return;

  const notificationId = await ctx.db.insert("notifications", {
    ...fields,
    dedupeKey,
    status: "queued",
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.notifications.attemptDelivery, {
    notificationId,
  });
}

export async function findByDedupeKey(ctx: MutationCtx, dedupeKey: string) {
  return await ctx.db
    .query("notifications")
    .withIndex("by_dedupe_key", (q) => q.eq("dedupeKey", dedupeKey))
    .unique();
}

/**
 * Starts one delivery attempt and schedules the next one before knowing how this
 * one ends. Convex runs scheduled mutations exactly once but actions at most
 * once, so this keeps retrying even if the webhook call crashes half-way, or if
 * n8n accepts the webhook and then dies. It stops once the row is settled.
 */
export const attemptDelivery = internalMutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const notification = await ctx.db.get("notifications", notificationId);
    if (!notification) return null;
    if (notification.status !== "queued" && notification.status !== "sending") {
      return null;
    }

    const leaseLeft = (notification.leaseExpiresAt ?? 0) - Date.now();
    if (notification.status === "sending" && leaseLeft > 0) {
      await ctx.scheduler.runAfter(
        leaseLeft,
        internal.notifications.attemptDelivery,
        { notificationId },
      );
      return null;
    }

    // Only gets here if the loan changed while n8n held the notification.
    if (await isOutdated(ctx, notification)) {
      await ctx.db.patch("notifications", notificationId, {
        status: "superseded",
      });
      return null;
    }

    if (notification.attempts >= MAX_ATTEMPTS) {
      await ctx.db.patch("notifications", notificationId, {
        status: "failed",
        lastError: notification.lastError ?? "n8n never confirmed delivery",
      });
      return null;
    }

    await ctx.db.patch("notifications", notificationId, {
      status: "queued",
      attempts: notification.attempts + 1,
    });
    await ctx.scheduler.runAfter(0, internal.notifications.postToN8n, {
      notificationId,
    });
    await ctx.scheduler.runAfter(
      RETRY_DELAYS_MS[notification.attempts],
      internal.notifications.attemptDelivery,
      { notificationId },
    );
    return null;
  },
});

/** Exactly the fields that the template for this kind of email uses. */
export const getWebhookPayload = internalQuery({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const notification = await ctx.db.get("notifications", notificationId);
    // Settled or claimed since this delivery was scheduled.
    if (notification?.status !== "queued") return null;
    const loan = await ctx.db.get("loans", notification.loanId);
    const recipient = await ctx.db.get("users", notification.recipientId);
    if (!loan || !recipient) return null;

    const otherId =
      recipient._id === loan.lenderId ? loan.borrowerId : loan.lenderId;
    const [other, tool] = await Promise.all([
      ctx.db.get("users", otherId),
      ctx.db.get("tools", loan.toolId),
    ]);
    const { kind } = notification;
    const basics = {
      notificationId,
      kind,
      recipient: {
        email: recipient.email,
        firstName: firstName(recipient.name),
      },
      toolName: tool?.name ?? "a tool",
    };
    const otherPartyName = other ? publicName(other.name) : "A neighbor";
    const { startDate, endDate } = loan;

    switch (kind) {
      case "request_created":
      case "request_approved":
      case "request_cancelled":
        return { ...basics, otherPartyName, startDate, endDate };
      case "request_declined":
        return { ...basics, startDate, endDate };
      case "loan_returned":
        return { ...basics, otherPartyName };
      case "overdue_reminder":
        // n8n fetches these itself. See reminders.ts.
        return null;
    }
  },
});

export const postToN8n = internalAction({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }): Promise<null> => {
    const payload = await ctx.runQuery(
      internal.notifications.getWebhookPayload,
      { notificationId },
    );
    if (!payload) return null;

    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    let error: string | null = null;
    try {
      const response = await fetch(env.N8N_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: await sign(
            env.CONVEX_TO_N8N_SECRET,
            `${timestamp}.${body}`,
          ),
        },
        body,
        signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      });
      if (!response.ok) error = `n8n responded with HTTP ${response.status}`;
    } catch (cause) {
      error = `Could not reach n8n: ${cause instanceof Error ? cause.message : cause}`;
    }

    if (error) {
      console.error(`Notification ${notificationId}: ${error}`);
      await ctx.runMutation(internal.notifications.noteDeliveryError, {
        notificationId,
        error,
      });
    }
    return null;
  },
});

export const noteDeliveryError = internalMutation({
  args: { notificationId: v.id("notifications"), error: v.string() },
  handler: async (ctx, { notificationId, error }) => {
    const notification = await ctx.db.get("notifications", notificationId);
    if (notification?.status !== "queued") return null;
    await ctx.db.patch("notifications", notificationId, {
      lastError: sanitizeError(error),
    });
    return null;
  },
});

export type ClaimResult =
  | { claimed: true; notificationId: Id<"notifications"> }
  | {
      claimed: false;
      reason:
        | "unknown"
        | "already_sent"
        | "in_progress"
        | "superseded"
        | "not_overdue";
    };

/**
 * n8n must claim a notification before it emails. Of two overlapping runs only
 * one gets it. Repeating a claim from the same run succeeds, so n8n can safely
 * retry when a response gets lost. This is also the last moment to stop an email
 * that the loan has overtaken since n8n was told about it.
 */
export async function claimNotification(
  ctx: MutationCtx,
  notification: Doc<"notifications">,
  runId: string,
): Promise<ClaimResult> {
  if (notification.status === "sent") {
    return { claimed: false, reason: "already_sent" };
  }
  const heldByAnotherRun =
    notification.status === "sending" &&
    notification.claimedBy !== runId &&
    (notification.leaseExpiresAt ?? 0) > Date.now();
  if (heldByAnotherRun) return { claimed: false, reason: "in_progress" };
  if (await isOutdated(ctx, notification)) {
    await ctx.db.patch("notifications", notification._id, {
      status: "superseded",
    });
    return { claimed: false, reason: "superseded" };
  }

  await ctx.db.patch("notifications", notification._id, {
    status: "sending",
    claimedBy: runId,
    leaseExpiresAt: Date.now() + CLAIM_LEASE_MS,
  });
  return { claimed: true, notificationId: notification._id };
}

export const claim = internalMutation({
  args: { notificationId: v.string(), runId: v.string() },
  handler: async (ctx, args): Promise<ClaimResult> => {
    const id = ctx.db.normalizeId("notifications", args.notificationId);
    const notification = id && (await ctx.db.get("notifications", id));
    if (!notification) return { claimed: false, reason: "unknown" };
    return await claimNotification(ctx, notification, args.runId);
  },
});

export const recordResult = internalMutation({
  args: {
    notificationId: v.string(),
    runId: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ recorded: boolean }> => {
    const id = ctx.db.normalizeId("notifications", args.notificationId);
    const notification = id && (await ctx.db.get("notifications", id));
    // "sent" is final: a retried or late write-back changes nothing.
    if (!notification || notification.status === "sent") {
      return { recorded: false };
    }

    if (args.status === "sent") {
      await ctx.db.patch("notifications", notification._id, {
        status: "sent",
        sentAt: Date.now(),
        claimedBy: undefined,
        leaseExpiresAt: undefined,
        lastError: undefined,
      });
      if (notification.kind === "overdue_reminder") {
        await supersedeOlderReminders(ctx, notification);
      }
      return { recorded: true };
    }

    // Only the run holding the claim may give it up.
    if (
      notification.status !== "sending" ||
      notification.claimedBy !== args.runId
    ) {
      return { recorded: false };
    }
    // Convex retries request notifications. Reminders are n8n's to retry: the
    // next run picks the loan up again because nothing was sent.
    const isReminder = notification.kind === "overdue_reminder";
    if (isReminder) await supersedeOlderReminders(ctx, notification);
    const next = isReminder ? "failed" : "queued";
    await ctx.db.patch("notifications", notification._id, {
      status: (await isOutdated(ctx, notification)) ? "superseded" : next,
      claimedBy: undefined,
      leaseExpiresAt: undefined,
      lastError: sanitizeError(args.error ?? "Email could not be sent"),
    });
    return { recorded: true };
  },
});

export const retryFailed = adminMutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const notification = await ctx.db.get("notifications", notificationId);
    if (
      notification?.status !== "failed" ||
      notification.kind === "overdue_reminder"
    ) {
      throw appError("CONFLICT", "Only failed request emails can be retried.");
    }
    if (await isOutdated(ctx, notification)) {
      throw appError(
        "CONFLICT",
        "This email is out of date, because the request has moved on.",
      );
    }
    await ctx.db.patch("notifications", notificationId, {
      status: "queued",
      attempts: 0,
      lastError: undefined,
    });
    await ctx.scheduler.runAfter(0, internal.notifications.attemptDelivery, {
      notificationId,
    });
    return null;
  },
});
