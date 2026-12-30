import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getPickup, isBlocked, isMissed, type Pickup } from "./loanRules";

/**
 * Every approved loan of a tool, by start date. It needs no limit: they never
 * overlap, start at most 180 days ahead and leave the list when they end.
 */
export async function getBookings(ctx: QueryCtx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status_and_start_date", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
}

/** The loans that keep a tool from others. Both the wall and requests use it. */
export async function getReservations(ctx: QueryCtx, toolId: Id<"tools">) {
  return (await getBookings(ctx, toolId)).filter(
    (booking) => !isMissed(booking),
  );
}

export async function withPickup(
  ctx: QueryCtx,
  loan: Doc<"loans">,
): Promise<Doc<"loans"> & { pickup: Pickup }> {
  const others =
    loan.status === "approved" ? await getBookings(ctx, loan.toolId) : [];
  return { ...loan, pickup: getPickup(loan, others) };
}

/**
 * Call it when an approved loan has ended. Loans that should have begun in the
 * meantime keep the date, or later nobody could tell that they were held up.
 */
export async function noteToolIsBack(
  ctx: MutationCtx,
  ended: Doc<"loans">,
  today: string,
) {
  const open = await getBookings(ctx, ended.toolId);
  // By start date, because one that is missed no longer holds up the next.
  for (const [index, booking] of open.entries()) {
    const wasWaiting =
      booking.startDate <= today && isBlocked(booking, [ended]);
    if (wasWaiting && !isBlocked(booking, open)) {
      await ctx.db.patch("loans", booking._id, { toolBackOn: today });
      open[index] = { ...booking, toolBackOn: today };
    }
  }
}
