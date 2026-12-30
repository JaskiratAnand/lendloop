import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { getBookings, getReservations } from "./lib/bookings";
import { LIMITS, type Category } from "./lib/catalog";
import { getToday } from "./lib/dates";
import {
  adminMutation,
  appError,
  userMutation,
  userQuery,
} from "./lib/functions";
import { type Availability, getAvailability } from "./lib/loanRules";
import { publicName, singleLine } from "./lib/text";
import { setLoanStatus } from "./loans";
import { categoryValidator, conditionValidator } from "./schema";

const MAX_LISTINGS_PER_USER = 50;
/** Every tool on a page brings its reservations along, and reads are limited. */
const MAX_PAGE_SIZE = 100;

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

async function describeTool(ctx: QueryCtx, tool: Doc<"tools">, today: string) {
  const reservations = await getReservations(ctx, tool._id);
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
    availability: getAvailability(reservations, today),
    // Dates only: who has booked a tool is between them and the lender.
    bookedRanges: reservations.map(({ startDate, endDate }) => ({
      startDate,
      endDate,
    })),
  };
}

async function describeToolFor(
  ctx: QueryCtx,
  user: Doc<"users">,
  tool: Doc<"tools">,
  today: string,
) {
  const owner = await ctx.db.get("users", tool.ownerId);
  return {
    ...(await describeTool(ctx, tool, today)),
    isMine: tool.ownerId === user._id,
    ownerName: owner ? publicName(owner.name) : "Former member",
    ownerIsTrusted: owner?.trustedLender ?? false,
  };
}

/** One page of what hangs on the wall. Reads one category through its index. */
async function paginateListed(
  ctx: QueryCtx,
  paginationOpts: PaginationOptions,
  order: "asc" | "desc",
  category?: Category,
) {
  const tools = ctx.db.query("tools");
  const listed = category
    ? tools.withIndex("by_status_and_category", (q) =>
        q.eq("status", "listed").eq("category", category),
      )
    : tools.withIndex("by_status", (q) => q.eq("status", "listed"));
  return await listed.order(order).paginate({
    ...paginationOpts,
    numItems: Math.min(paginationOpts.numItems, MAX_PAGE_SIZE),
  });
}

const isAvailable = (tool: { availability: Availability }) =>
  tool.availability.status === "available";

/**
 * The only function that works without signing in. The `returns` validator makes
 * Convex reject any extra field, so owner details cannot leak by accident.
 *
 * It takes no date from the caller: by trying future ones, a visitor could find
 * out when a tool is booked. Reading the clock here makes caching less effective,
 * which is a fair price on this page.
 *
 * No index knows what is out today, so that is left out of a page after reading
 * it. A page can be short or empty while there are more, until `isDone`.
 */
export const listPublic = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({ name: v.string(), category: categoryValidator }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    const today = getToday();
    const tools = await paginateListed(ctx, paginationOpts, "asc");
    const described = await Promise.all(
      tools.page.map((tool) => describeTool(ctx, tool, today)),
    );
    return {
      ...tools,
      page: described
        .filter(isAvailable)
        .map(({ name, category }) => ({ name, category })),
    };
  },
});

/** Newest first. With `onlyAvailable`, pages can be short, as in `listPublic`. */
export const list = userQuery({
  args: {
    today: v.string(),
    category: v.optional(categoryValidator),
    onlyAvailable: v.optional(v.boolean()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { today, category, onlyAvailable, paginationOpts }) => {
    const tools = await paginateListed(ctx, paginationOpts, "desc", category);
    const page = await Promise.all(
      tools.page.map((tool) => describeToolFor(ctx, ctx.user, tool, today)),
    );
    return { ...tools, page: onlyAvailable ? page.filter(isAvailable) : page };
  },
});

/** One listing, wherever it is in the list. The ID can come from any link. */
export const get = userQuery({
  args: { toolId: v.string(), today: v.string() },
  handler: async (ctx, { toolId, today }) => {
    const id = ctx.db.normalizeId("tools", toolId);
    const tool = id && (await ctx.db.get("tools", id));
    if (!tool || tool.status === "removed") return null;
    return await describeToolFor(ctx, ctx.user, tool, today);
  },
});

export const listMine = userQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner_and_status", (q) =>
        q.eq("ownerId", ctx.user._id).eq("status", "listed"),
      )
      .order("desc")
      .take(MAX_LISTINGS_PER_USER);
    return await Promise.all(
      tools.map((tool) => describeTool(ctx, tool, today)),
    );
  },
});

function cleanToolFields<Fields extends { name: string; description: string }>(
  fields: Fields,
): Fields {
  const name = singleLine(fields.name);
  const description = fields.description.trim();
  if (!name) throw appError("INVALID", "Give the tool a name.");
  if (!description) throw appError("INVALID", "Add a short description.");
  if (name.length > LIMITS.toolName) {
    throw appError(
      "INVALID",
      `Keep the name under ${LIMITS.toolName} characters.`,
    );
  }
  if (description.length > LIMITS.toolDescription) {
    throw appError(
      "INVALID",
      `Keep the description under ${LIMITS.toolDescription} characters.`,
    );
  }
  return { ...fields, name, description };
}

async function getOwnTool(
  ctx: MutationCtx,
  user: Doc<"users">,
  toolId: Id<"tools">,
) {
  const tool = await ctx.db.get("tools", toolId);
  if (!tool || tool.status === "removed") {
    throw appError("NOT_FOUND", "That listing no longer exists.");
  }
  if (tool.ownerId !== user._id) {
    throw appError("FORBIDDEN", "You can only change your own listings.");
  }
  return tool;
}

export const create = userMutation({
  args: toolFields,
  handler: async (ctx, fields) => {
    const existing = await ctx.db
      .query("tools")
      .withIndex("by_owner_and_status", (q) =>
        q.eq("ownerId", ctx.user._id).eq("status", "listed"),
      )
      .take(MAX_LISTINGS_PER_USER);
    if (existing.length >= MAX_LISTINGS_PER_USER) {
      throw appError(
        "CONFLICT",
        `You can list up to ${MAX_LISTINGS_PER_USER} tools.`,
      );
    }
    return await ctx.db.insert("tools", {
      ...cleanToolFields(fields),
      ownerId: ctx.user._id,
      status: "listed",
    });
  },
});

export const update = userMutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...fields }) => {
    const tool = await getOwnTool(ctx, ctx.user, toolId);
    await ctx.db.patch("tools", tool._id, cleanToolFields(fields));
    return null;
  },
});

async function removeListing(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  removedBy: Id<"users">,
) {
  await ctx.db.patch("tools", toolId, { status: "removed", removedBy });
  // Nobody should be left waiting on a tool that is gone.
  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status_and_start_date", (q) =>
      q.eq("toolId", toolId).eq("status", "requested"),
    )
    .collect();
  for (const loan of pending) await setLoanStatus(ctx, loan, "declined");
}

export const remove = userMutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const tool = await getOwnTool(ctx, ctx.user, toolId);
    if ((await getBookings(ctx, tool._id)).length > 0) {
      throw appError(
        "CONFLICT",
        "This tool has an active or upcoming loan. Finish or cancel it first.",
      );
    }
    await removeListing(ctx, tool._id, ctx.user._id);
    return null;
  },
});

/**
 * Admins can remove any listing, even one that is out on loan. That loan stays
 * open, so the borrower still gets reminders and the lender gets the tool back.
 */
export const removeAsAdmin = adminMutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.status === "removed") {
      throw appError("NOT_FOUND", "That listing no longer exists.");
    }
    await removeListing(ctx, tool._id, ctx.user._id);
    return null;
  },
});
