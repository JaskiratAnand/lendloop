import { literals } from "convex-helpers/validators";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  CATEGORIES,
  CONDITIONS,
  type Category,
  type Condition,
} from "./lib/catalog";
import { LOAN_STATUSES } from "./lib/loanRules";

const keysOf = <Key extends string>(record: Record<Key, string>) =>
  Object.keys(record) as Key[];

export const categoryValidator = literals(...keysOf<Category>(CATEGORIES));
export const conditionValidator = literals(...keysOf<Condition>(CONDITIONS));
export const roleValidator = literals("admin", "user");

export const NOTIFICATION_KINDS = [
  "request_created",
  "request_approved",
  "request_declined",
  "request_cancelled",
  "loan_returned",
  "overdue_reminder",
] as const;
export const notificationKindValidator = literals(...NOTIFICATION_KINDS);

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    // Needed to deliver notifications. Shown only to the other party of an
    // approved loan, so they can arrange the hand-over.
    email: v.string(),
    role: roleValidator,
    trustedLender: v.boolean(),
  })
    .index("by_token_identifier", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    // Removal is a status change: past loans still need the tool's name.
    status: literals("listed", "removed"),
    removedBy: v.optional(v.id("users")),
  })
    .index("by_status", ["status"])
    .index("by_status_and_category", ["status", "category"])
    .index("by_owner_and_status", ["ownerId", "status"]),

  // A borrow request and the loan it turns into are one document.
  loans: defineTable({
    toolId: v.id("tools"),
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: literals(...LOAN_STATUSES),
    // Set if the tool was still out on an earlier loan when this one began: the
    // day it came back. Without it, a missed pickup looks like a late return.
    toolBackOn: v.optional(v.string()),
  })
    .index("by_tool_and_status_and_start_date", [
      "toolId",
      "status",
      "startDate",
    ])
    .index("by_lender_and_status", ["lenderId", "status"])
    .index("by_borrower_and_status", ["borrowerId", "status"])
    .index("by_status_and_end_date", ["status", "endDate"]),

  // One row per email we owe someone. It is the outbox for request
  // notifications, the idempotency record for n8n, and the activity feed.
  notifications: defineTable({
    loanId: v.id("loans"),
    recipientId: v.id("users"),
    kind: notificationKindValidator,
    dedupeKey: v.string(),
    // "superseded": never delivered, and settled because the loan has moved on
    // or a later reminder took over. So "failed" is only what is outstanding.
    status: literals("queued", "sending", "sent", "failed", "superseded"),
    attempts: v.number(),
    // While "sending": which n8n execution holds it, and until when.
    claimedBy: v.optional(v.string()),
    leaseExpiresAt: v.optional(v.number()),
    sentAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
  })
    .index("by_loan", ["loanId"])
    .index("by_loan_and_status", ["loanId", "status"])
    .index("by_dedupe_key", ["dedupeKey"])
    .index("by_status_and_kind", ["status", "kind"]),

  // Written by the n8n error workflow.
  workflowErrors: defineTable({
    reportId: v.string(),
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.string(),
    message: v.string(),
  }).index("by_report_id", ["reportId"]),

  // When each scheduled workflow last checked in. A schedule that never fires
  // raises no error, so its absence has to be visible instead.
  heartbeats: defineTable({
    workflow: v.string(),
    lastSeenAt: v.number(),
  }).index("by_workflow", ["workflow"]),
});
