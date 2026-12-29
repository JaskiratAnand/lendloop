import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { Category, Condition } from "./lib/catalog";
import { addDays, getToday } from "./lib/dates";

const NEIGHBORS = {
  priya: { name: "Priya Sharma", trustedLender: true },
  marcus: { name: "Marcus Lee", trustedLender: false },
  elena: { name: "Elena Rossi", trustedLender: false },
};

type NeighborKey = keyof typeof NEIGHBORS;

const TOOLS: {
  owner: NeighborKey;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
}[] = [
  {
    owner: "priya",
    name: "Cordless drill, 18V",
    category: "power_tools",
    condition: "good",
    description: "Two batteries and a charger. Please bring your own bits.",
  },
  {
    owner: "priya",
    name: "Pressure washer",
    category: "cleaning",
    condition: "good",
    description: "Great for patios. Needs an outdoor tap and a socket nearby.",
  },
  {
    owner: "priya",
    name: "Hedge trimmer",
    category: "garden",
    condition: "fair",
    description: "Corded, 45 cm blade. Extension lead included.",
  },
  {
    owner: "marcus",
    name: "4-person tent",
    category: "camping",
    condition: "like_new",
    description: "Used twice. Goes up in ten minutes. Please return it dry.",
  },
  {
    owner: "marcus",
    name: "Stand mixer",
    category: "kitchen",
    condition: "good",
    description: "4.8 L bowl with dough hook, whisk and paddle.",
  },
  {
    owner: "elena",
    name: "Socket set, 94 pieces",
    category: "hand_tools",
    condition: "well_used",
    description: "Complete, with a few scratches. Metric and imperial.",
  },
];

/**
 * Demo neighbors, listings and one overdue loan, so the reminder workflow has
 * something to do. (The app itself refuses to book dates in the past.)
 *
 *   pnpm convex run seed:demo
 *   pnpm convex run seed:demo '{"borrowerEmail":"you@example.com"}'
 *
 * Pass the email you signed in with to make the overdue loan yours. Running it
 * again changes nothing. The neighbors cannot sign in: no Clerk token can carry
 * their identifiers.
 */
export const demo = internalMutation({
  args: { borrowerEmail: v.optional(v.string()) },
  handler: async (ctx, { borrowerEmail }) => {
    const today = getToday();

    const alreadySeeded = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", "demo|priya"),
      )
      .unique();
    if (alreadySeeded) return "Already seeded, nothing changed.";

    const userIds = {} as Record<NeighborKey, Id<"users">>;
    for (const key of Object.keys(NEIGHBORS) as NeighborKey[]) {
      userIds[key] = await ctx.db.insert("users", {
        ...NEIGHBORS[key],
        tokenIdentifier: `demo|${key}`,
        email: `${key}@example.com`,
        role: "user",
      });
    }

    let borrowerId = userIds.marcus;
    if (borrowerEmail) {
      const borrower = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", borrowerEmail))
        .unique();
      if (!borrower) throw new Error("Sign in with that email first.");
      borrowerId = borrower._id;
    }

    for (const { owner, ...tool } of TOOLS) {
      const toolId = await ctx.db.insert("tools", {
        ...tool,
        ownerId: userIds[owner],
        status: "listed",
      });
      if (tool.name === "Pressure washer") {
        await ctx.db.insert("loans", {
          toolId,
          lenderId: userIds[owner],
          borrowerId,
          startDate: addDays(today, -6),
          endDate: addDays(today, -2),
          status: "approved",
        });
      }
    }
    return "Seeded 3 neighbors, 6 tools and 1 overdue loan.";
  },
});
