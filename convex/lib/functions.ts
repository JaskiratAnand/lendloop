/**
 * Every client-callable function is built from one of these, so authentication
 * and role checks happen before the handler runs and cannot be forgotten.
 * There are two exceptions: `tools.listPublic` is open to everyone, and
 * `users.syncProfile` runs before there is a profile to load.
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

/**
 * Checked on every call and not only at sign-in, because an address can lose
 * its verification later. `users.syncProfile` uses this directly, since it
 * creates the profile that the wrappers below ask for.
 */
export async function requireIdentity(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw appError("UNAUTHENTICATED", "Please sign in first.");
  const { email, emailVerified } = identity;
  // Without the claim nobody knows whether the address is verified, so a
  // forgotten Clerk setting must not let people in.
  if (!email || emailVerified === undefined) {
    throw appError(
      "INVALID",
      "Your sign-in token has no verified email. Add the session claims from the README in Clerk.",
    );
  }
  if (emailVerified !== true) {
    throw appError("FORBIDDEN", "Verify your email address to continue.");
  }
  return { ...identity, email };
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
