import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/**
 * Every approved loan of a tool, by start date. Both the wall and requests use
 * it. It needs no limit: the loans never overlap, start at most 180 days ahead
 * and leave the list when they end.
 */
export async function getBookings(ctx: QueryCtx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status_and_start_date", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
}
