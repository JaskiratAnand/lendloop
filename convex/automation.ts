import { v } from "convex/values";
import { internalMutation, type QueryCtx } from "./_generated/server";
import { adminQuery } from "./lib/functions";
import { sanitizeError, singleLine } from "./lib/text";
import { NOTIFICATION_KINDS } from "./schema";

export const OVERDUE_REMINDERS = "overdue-reminders";

export const recordHeartbeat = internalMutation({
  args: { workflow: v.string() },
  handler: async (ctx, { workflow }) => {
    const existing = await ctx.db
      .query("heartbeats")
      .withIndex("by_workflow", (q) => q.eq("workflow", workflow))
      .unique();
    const lastSeenAt = Date.now();
    if (existing) {
      await ctx.db.patch("heartbeats", existing._id, { lastSeenAt });
    } else {
      await ctx.db.insert("heartbeats", { workflow, lastSeenAt });
    }
    return null;
  },
});

export const recordWorkflowError = internalMutation({
  args: {
    // Unique per report. n8n execution IDs restart when its database is reset.
    reportId: v.string(),
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args): Promise<{ recorded: boolean }> => {
    const existing = await ctx.db
      .query("workflowErrors")
      .withIndex("by_report_id", (q) => q.eq("reportId", args.reportId))
      .unique();
    if (existing) return { recorded: false };
    await ctx.db.insert("workflowErrors", {
      reportId: args.reportId,
      executionId: args.executionId.slice(0, 80),
      workflowName: singleLine(args.workflowName).slice(0, 120),
      nodeName: singleLine(args.nodeName).slice(0, 120),
      message: sanitizeError(args.message),
    });
    return { recorded: true };
  },
});

/**
 * "failed" is only what is still outstanding, because settled failures become
 * "superseded". So the limit cannot be used up by old news. Each kind is read on
 * its own, so that many of one cannot hide the others.
 */
async function listUndelivered(ctx: QueryCtx) {
  const failed = await Promise.all(
    NOTIFICATION_KINDS.map((kind) =>
      ctx.db
        .query("notifications")
        .withIndex("by_status_and_kind", (q) =>
          q.eq("status", "failed").eq("kind", kind),
        )
        .order("desc")
        .take(20),
    ),
  );
  return failed.flat().sort((a, b) => b._creationTime - a._creationTime);
}

/** Everything an admin needs to answer "is the automation healthy?". */
export const getHealth = adminQuery({
  args: {},
  handler: async (ctx) => {
    const [heartbeat, failed, workflowErrors] = await Promise.all([
      ctx.db
        .query("heartbeats")
        .withIndex("by_workflow", (q) => q.eq("workflow", OVERDUE_REMINDERS))
        .unique(),
      listUndelivered(ctx),
      ctx.db.query("workflowErrors").order("desc").take(20),
    ]);

    return {
      remindersLastRanAt: heartbeat?.lastSeenAt ?? null,
      failedNotifications: await Promise.all(
        failed.map(async (notification) => {
          const loan = await ctx.db.get("loans", notification.loanId);
          const tool = loan && (await ctx.db.get("tools", loan.toolId));
          return {
            _id: notification._id,
            kind: notification.kind,
            toolName: tool?.name ?? "Deleted tool",
            lastError: notification.lastError ?? null,
            createdAt: notification._creationTime,
            canRetry: notification.kind !== "overdue_reminder",
          };
        }),
      ),
      workflowErrors: workflowErrors.map((error) => ({
        _id: error._id,
        executionId: error.executionId,
        workflowName: error.workflowName,
        nodeName: error.nodeName,
        message: error.message,
        at: error._creationTime,
      })),
    };
  },
});
