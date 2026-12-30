/**
 * The outbox behind every email.
 *
 * A row is written in the same transaction as the status change it describes,
 * so a notification can never be lost between the two. From there:
 *
 *   queued --claim by n8n--> sending --email sent--> sent
 *     ^                         |
 *     +---- n8n reports failure or its lease expires ----+   (after 5 attempts: failed)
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
} from "./_generated/server";
import { appError, adminMutation } from "./lib/functions";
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
 * n8n accepts the webhook and then dies. Once the row is "sent" it stops.
 */
export const attemptDelivery = internalMutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const notification = await ctx.db.get("notifications", notificationId);
    if (!notification) return null;
    if (notification.status === "sent" || notification.status === "failed") {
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
    if (!notification) return null;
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
      reason: "unknown" | "already_sent" | "in_progress" | "not_overdue";
    };

/**
 * n8n must claim a notification before it emails. Of two overlapping runs only
 * one gets it. Repeating a claim from the same run succeeds, so n8n can safely
 * retry when a response gets lost.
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
      return { recorded: true };
    }

    // Only the run holding the claim may give it up.
    if (
      notification.status !== "sending" ||
      notification.claimedBy !== args.runId
    ) {
      return { recorded: false };
    }
    await ctx.db.patch("notifications", notification._id, {
      // Convex retries request notifications. Reminders are n8n's to retry: the
      // next run picks the loan up again because nothing was sent.
      status: notification.kind === "overdue_reminder" ? "failed" : "queued",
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
