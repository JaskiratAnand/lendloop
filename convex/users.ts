import { v } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import {
  adminMutation,
  adminQuery,
  appError,
  findUserByToken,
  requireIdentity,
  userQuery,
} from "./lib/functions";
import { publicName, singleLine } from "./lib/text";
import { roleValidator } from "./schema";

/**
 * Copies the signed-in person's name and email from their Clerk token. The
 * client calls this after sign-in. Everything stored comes from the verified
 * token, never from arguments, and new users always start as "user".
 */
export const syncProfile = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    // Without the claim nobody knows whether the address is verified, so a
    // forgotten Clerk setting must not let people in.
    if (!identity.email || identity.emailVerified === undefined) {
      throw appError(
        "INVALID",
        "Your sign-in token has no verified email. Add the session claims from the README in Clerk.",
      );
    }
    if (!identity.emailVerified) {
      throw appError("FORBIDDEN", "Verify your email address to continue.");
    }

    const profile = {
      name: singleLine(identity.name ?? "").slice(0, 80) || "Neighbor",
      email: identity.email,
    };
    const existing = await findUserByToken(ctx, identity.tokenIdentifier);
    if (!existing) {
      await ctx.db.insert("users", {
        ...profile,
        tokenIdentifier: identity.tokenIdentifier,
        role: "user",
        trustedLender: false,
      });
    } else if (
      existing.name !== profile.name ||
      existing.email !== profile.email
    ) {
      await ctx.db.patch("users", existing._id, profile);
    }
    return null;
  },
});

export const me = userQuery({
  args: {},
  handler: async (ctx) => ({ role: ctx.user.role }),
});

/** Admins tell members apart by name and listings. Emails are not included. */
export const listMembers = adminQuery({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").order("desc").take(200);
    return await Promise.all(
      users.map(async (user) => {
        const listings = await ctx.db
          .query("tools")
          .withIndex("by_owner_and_status", (q) =>
            q.eq("ownerId", user._id).eq("status", "listed"),
          )
          .take(100);
        return {
          _id: user._id,
          name: publicName(user.name),
          role: user.role,
          trustedLender: user.trustedLender,
          listingCount: listings.length,
        };
      }),
    );
  },
});

export const setTrustedLender = adminMutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    if (!(await ctx.db.get("users", userId))) {
      throw appError("NOT_FOUND", "That member no longer exists.");
    }
    await ctx.db.patch("users", userId, { trustedLender: trusted });
    return null;
  },
});

/**
 * Internal on purpose: there is no in-app path to becoming an admin. Run it as
 * the operator: pnpm convex run users:setRole '{"email":"…","role":"admin"}'
 */
export const setRole = internalMutation({
  args: { email: v.string(), role: roleValidator },
  handler: async (ctx, { email, role }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user) throw new Error("No user with that email has signed in yet.");
    await ctx.db.patch("users", user._id, { role });
    return null;
  },
});
