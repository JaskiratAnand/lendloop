/// <reference types="vite/client" />
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { expect, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { addDays, getToday, toIsoDate } from "./lib/dates";
import { sign } from "./lib/signature";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.test.ts"]);

export const NOW = Date.parse("2026-06-15T12:00:00Z");
export const today = toIsoDate(NOW);
export const inDays = (days: number) => addDays(today, days);

export const DRILL = {
  name: "Drill",
  category: "power_tools",
  condition: "good",
  description: "18V, two batteries",
} as const;

export type Backend = ReturnType<typeof convexTest<typeof schema.tables>>;

export function createBackend() {
  const t = convexTest(schema, modules);
  registerRateLimiter(t);
  return t;
}

/** Signs a person in the way the app does: identity first, then profile. */
export async function signIn(t: Backend, name: string) {
  const user = t.withIdentity({
    tokenIdentifier: `clerk|${name}`,
    name: `${name} Example`,
    email: `${name.toLowerCase()}@example.com`,
    emailVerified: true,
  });
  await user.mutation(api.users.syncProfile, {});
  return user;
}

export type SignedInUser = Awaited<ReturnType<typeof signIn>>;

export async function requestLoan(
  borrower: SignedInUser,
  toolId: Id<"tools">,
  startDate = today,
  endDate = startDate,
) {
  return await borrower.mutation(api.loans.request, {
    toolId,
    startDate,
    endDate,
  });
}

type Page<Item> = {
  page: Item[];
  isDone: boolean;
  continueCursor: string;
};
type PaginationOpts = { numItems: number; cursor: string | null };

/** Every page, one after the other. */
export async function readPages<Item>(
  read: (paginationOpts: PaginationOpts) => Promise<Page<Item>>,
  numItems = 50,
): Promise<Item[][]> {
  const pages: Item[][] = [];
  let cursor: string | null = null;
  let isDone = false;
  while (!isDone) {
    const result: Page<Item> = await read({ numItems, cursor });
    pages.push(result.page);
    cursor = result.continueCursor;
    isDone = result.isDone;
  }
  return pages;
}

export const listPublic = async (t: Backend) =>
  (
    await readPages((paginationOpts) =>
      t.query(api.tools.listPublic, { paginationOpts }),
    )
  ).flat();

/** The wall as a member sees it, on the day that it is. */
export const listTools = async (user: SignedInUser) =>
  (
    await readPages((paginationOpts) =>
      user.query(api.tools.list, { today: getToday(), paginationOpts }),
    )
  ).flat();

/** Skips the app's rules, for what takes days or a crowd to build up. */
export async function insertLoan(
  t: Backend,
  toolId: Id<"tools">,
  loan: Pick<Doc<"loans">, "startDate" | "endDate" | "status">,
) {
  return await t.run(async (ctx) => {
    const tool = (await ctx.db.get("tools", toolId))!;
    const borrower = await ctx.db
      .query("users")
      .filter((q) => q.neq(q.field("_id"), tool.ownerId))
      .first();
    return await ctx.db.insert("loans", {
      toolId,
      lenderId: tool.ownerId,
      borrowerId: borrower!._id,
      ...loan,
    });
  });
}

export async function signInAsAdmin(t: Backend) {
  const admin = await signIn(t, "Ada");
  await t.mutation(internal.users.setRole, {
    email: "ada@example.com",
    role: "admin",
  });
  return admin;
}

export function expectError(promise: Promise<unknown>, code: string) {
  return expect(promise).rejects.toMatchObject({ data: { code } });
}

export async function getNotifications(t: Backend) {
  return await t.run((ctx) => ctx.db.query("notifications").collect());
}

/** Calls an endpoint the way n8n does, with a correct signature by default. */
export async function callFromN8n(
  t: Backend,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  tamper: { secret?: string; timestamp?: number; signedPath?: string } = {},
) {
  const text = body === undefined ? "" : JSON.stringify(body);
  const timestamp = (
    tamper.timestamp ?? Math.floor(Date.now() / 1000)
  ).toString();
  const signature = await sign(
    tamper.secret ?? process.env.N8N_TO_CONVEX_SECRET!,
    `${timestamp}.${method}.${tamper.signedPath ?? path}.${text}`,
  );
  return await t.fetch(path, {
    method,
    headers: {
      "x-lendloop-timestamp": timestamp,
      "x-lendloop-signature": signature,
    },
    ...(method === "POST" ? { body: text } : {}),
  });
}

export function mockN8n(respond: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(async () => respond());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
