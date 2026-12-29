/**
 * Every client-callable function is built from one of these, so authentication
 * and role checks happen before the handler runs and cannot be forgotten.
 * The single exception is `tools.listPublic`, which uses a plain `query`.
 */
import {
  customCtx,
  customMutation,
  customQuery,
} from "convex-helpers/server/customFunctions";
import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";

type ErrorCode =
  | "UNAUTHENTICATED"
  | "PROFILE_MISSING"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID"
  | "CONFLICT";

/** ConvexError messages reach the client; plain Errors are hidden in production. */
export function appError(code: ErrorCode, message: string) {
  return new ConvexError({ code, message });
}

export async function requireIdentity(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw appError("UNAUTHENTICATED", "Please sign in first.");
  return identity;
}

export async function findUserByToken(
  ctx: QueryCtx | MutationCtx,
  tokenIdentifier: string,
): Promise<Doc<"users"> | null> {
  return await ctx.db
    .query("users")
    .withIndex("by_token_identifier", (q) =>
      q.eq("tokenIdentifier", tokenIdentifier),
    )
    .unique();
}

async function requireUser(ctx: QueryCtx | MutationCtx) {
  const identity = await requireIdentity(ctx);
  const user = await findUserByToken(ctx, identity.tokenIdentifier);
  if (!user) {
    throw appError("PROFILE_MISSING", "Your profile is still being set up.");
  }
  return user;
}

async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw appError("FORBIDDEN", "Only admins can do this.");
  }
  return user;
}

const withUser = customCtx(async (ctx: QueryCtx | MutationCtx) => ({
  user: await requireUser(ctx),
}));
const withAdmin = customCtx(async (ctx: QueryCtx | MutationCtx) => ({
  user: await requireAdmin(ctx),
}));

export const userQuery = customQuery(query, withUser);
export const userMutation = customMutation(mutation, withUser);
export const adminQuery = customQuery(query, withAdmin);
export const adminMutation = customMutation(mutation, withAdmin);
