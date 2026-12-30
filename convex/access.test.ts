import type { FunctionReturnType } from "convex/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  createBackend,
  DRILL,
  expectError,
  inDays,
  insertLoan,
  mockN8n,
  NOW,
  requestLoan,
  signIn,
  signInAsAdmin,
  today,
  type Backend,
  type SignedInUser,
} from "./testing.helpers";

const firstPage = { paginationOpts: { numItems: 50, cursor: null } };

let t: Backend;
let lender: SignedInUser;
let borrower: SignedInUser;
let stranger: SignedInUser;
let toolId: Id<"tools">;

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW });
  mockN8n(() => new Response(null, { status: 202 }));
  t = createBackend();
  lender = await signIn(t, "Lena");
  borrower = await signIn(t, "Ben");
  stranger = await signIn(t, "Sam");
  toolId = await lender.mutation(api.tools.create, DRILL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("signed out", () => {
  test("sees only the name and category of available tools", async () => {
    expect(await t.query(api.tools.listPublic, {})).toEqual([
      { name: "Drill", category: "power_tools" },
    ]);
  });

  test("does not see tools that are on loan", async () => {
    const loanId = await requestLoan(borrower, toolId);
    await lender.mutation(api.loans.approve, { loanId });
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });

  test("cannot pick a date to find out when a tool is booked", async () => {
    const startDate = inDays(5);
    const loanId = await requestLoan(borrower, toolId, startDate, inDays(6));
    await lender.mutation(api.loans.approve, { loanId });
    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
    await expect(
      // @ts-expect-error: the public list takes no arguments.
      t.query(api.tools.listPublic, { today: startDate }),
    ).rejects.toThrow("Unexpected field `today`");
  });

  test("cannot call anything else", async () => {
    await expectError(t.query(api.tools.list, { today }), "UNAUTHENTICATED");
    await expectError(t.query(api.loans.listMine, {}), "UNAUTHENTICATED");
    await expectError(t.mutation(api.tools.create, DRILL), "UNAUTHENTICATED");
    await expectError(t.mutation(api.users.syncProfile, {}), "UNAUTHENTICATED");
  });
});

test("a tool is out for everyone, however many bookings came first", async () => {
  for (let day = 1; day <= 100; day++) {
    await insertLoan(t, toolId, {
      startDate: inDays(day),
      endDate: inDays(day),
      status: "approved",
    });
  }
  const loanId = await requestLoan(borrower, toolId);
  await lender.mutation(api.loans.approve, { loanId });

  expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  const [tool] = await stranger.query(api.tools.list, { today });
  expect(tool.availability).toEqual({ status: "on_loan", dueBack: today });
  expect(tool.bookedRanges).toHaveLength(101);
  expect(tool.bookedRanges).toContainEqual({
    startDate: today,
    endDate: today,
  });
  await expectError(requestLoan(stranger, toolId), "CONFLICT");
});

describe("listings", () => {
  test("only the owner can edit or delete", async () => {
    await expectError(
      stranger.mutation(api.tools.update, { toolId, ...DRILL, name: "Mine" }),
      "FORBIDDEN",
    );
    await expectError(
      stranger.mutation(api.tools.remove, { toolId }),
      "FORBIDDEN",
    );
    await lender.mutation(api.tools.update, { toolId, ...DRILL, name: "Saw" });
    const [tool] = await lender.query(api.tools.listMine, { today });
    expect(tool.name).toBe("Saw");
  });

  test("never expose the owner's email or full name", async () => {
    const tools = await borrower.query(api.tools.list, { today });
    expect(tools[0].ownerName).toBe("Lena E.");
    expect(JSON.stringify(tools)).not.toContain("example.com");
  });

  test.each([
    ["an empty name", { name: "   " }],
    ["a name over 80 characters", { name: "x".repeat(81) }],
    ["an empty description", { description: "" }],
  ])("are refused with %s", async (_, fields) => {
    await expectError(
      lender.mutation(api.tools.create, { ...DRILL, ...fields }),
      "INVALID",
    );
  });

  test("cannot be deleted while a loan is active", async () => {
    const loanId = await requestLoan(borrower, toolId);
    await lender.mutation(api.loans.approve, { loanId });
    await expectError(
      lender.mutation(api.tools.remove, { toolId }),
      "CONFLICT",
    );
  });

  test("deleting one declines its pending requests", async () => {
    await requestLoan(borrower, toolId);
    await lender.mutation(api.tools.remove, { toolId });
    const [loan] = await borrower.query(api.loans.listMine, {});
    expect(loan.status).toBe("declined");
  });
});

describe("loans", () => {
  test("only the lender can approve, decline or mark as returned", async () => {
    const loanId = await requestLoan(borrower, toolId);
    for (const action of [
      api.loans.approve,
      api.loans.decline,
      api.loans.markReturned,
    ]) {
      await expectError(borrower.mutation(action, { loanId }), "CONFLICT");
      await expectError(stranger.mutation(action, { loanId }), "NOT_FOUND");
    }
    await lender.mutation(api.loans.approve, { loanId });
    await lender.mutation(api.loans.markReturned, { loanId });
  });

  test("strangers cannot cancel someone else's request", async () => {
    const loanId = await requestLoan(borrower, toolId);
    await expectError(
      stranger.mutation(api.loans.cancel, { loanId }),
      "NOT_FOUND",
    );
  });

  test("are visible only to the two parties", async () => {
    await requestLoan(borrower, toolId);
    expect(await borrower.query(api.loans.listMine, {})).toHaveLength(1);
    expect(await lender.query(api.loans.listIncoming, {})).toHaveLength(1);
    expect(await stranger.query(api.loans.listMine, {})).toHaveLength(0);
    expect(await stranger.query(api.loans.listIncoming, {})).toHaveLength(0);
  });

  test("share contact details only while approved", async () => {
    const email = async () =>
      (await borrower.query(api.loans.listMine, {}))[0].otherParty.email;

    const loanId = await requestLoan(borrower, toolId);
    expect(await email()).toBeNull();
    await lender.mutation(api.loans.approve, { loanId });
    expect(await email()).toBe("lena@example.com");
    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await email()).toBeNull();
  });

  test("cannot be requested for your own tool or for past dates", async () => {
    await expectError(requestLoan(lender, toolId), "INVALID");
    await expectError(requestLoan(borrower, toolId, inDays(-1)), "INVALID");
    await expectError(
      requestLoan(borrower, toolId, inDays(2), inDays(1)),
      "INVALID",
    );
  });

  test("last at most 30 days and start within 180", async () => {
    await expectError(
      requestLoan(borrower, toolId, today, inDays(30)),
      "INVALID",
    );
    await requestLoan(borrower, toolId, today, inDays(29));

    await expectError(requestLoan(stranger, toolId, inDays(181)), "INVALID");
    await expectError(
      requestLoan(stranger, toolId, inDays(180), inDays(210)),
      "INVALID",
    );
    await requestLoan(stranger, toolId, inDays(180), inDays(209));
  });

  test("cannot be cancelled once they have started", async () => {
    const loanId = await requestLoan(borrower, toolId, today, inDays(2));
    await lender.mutation(api.loans.approve, { loanId });
    await expectError(
      borrower.mutation(api.loans.cancel, { loanId }),
      "CONFLICT",
    );
  });

  test("cannot double-book a tool", async () => {
    const first = await requestLoan(borrower, toolId, inDays(1), inDays(3));
    const second = await requestLoan(stranger, toolId, inDays(3), inDays(5));
    await lender.mutation(api.loans.approve, { loanId: first });

    const [competing] = await stranger.query(api.loans.listMine, {});
    expect(competing).toMatchObject({ _id: second, status: "declined" });
    await expectError(
      requestLoan(stranger, toolId, inDays(2), inDays(2)),
      "CONFLICT",
    );
    await requestLoan(stranger, toolId, inDays(4), inDays(5));
  });

  test("stay listed while open, however many others there are", async () => {
    const approved = await requestLoan(borrower, toolId);
    await lender.mutation(api.loans.approve, { loanId: approved });
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...loan } = (await ctx.db.get(
        "loans",
        approved,
      ))!;
      for (let i = 0; i < 60; i++) {
        await ctx.db.insert("loans", { ...loan, status: "returned" });
        await ctx.db.insert("loans", loan);
      }
    });
    for (const loans of [
      await borrower.query(api.loans.listMine, {}),
      await lender.query(api.loans.listIncoming, {}),
    ]) {
      expect(loans.map((loan) => loan._id)).toContain(approved);
    }
  });

  test("request-and-cancel loops hit the rate limit", async () => {
    for (let i = 0; i < 10; i++) {
      const loanId = await requestLoan(borrower, toolId, inDays(1));
      await borrower.mutation(api.loans.cancel, { loanId });
    }
    await expectError(requestLoan(borrower, toolId, inDays(1)), "CONFLICT");
  });
});

describe("roles", () => {
  test("new users are never admins, and users cannot use admin functions", async () => {
    expect(await stranger.query(api.users.me, {})).toEqual({ role: "user" });
    const userId = await t.run(
      async (ctx) => (await ctx.db.query("users").first())!._id,
    );
    await expectError(
      stranger.query(api.loans.listAll, firstPage),
      "FORBIDDEN",
    );
    await expectError(stranger.query(api.users.listMembers, {}), "FORBIDDEN");
    await expectError(
      stranger.query(api.automation.getHealth, {}),
      "FORBIDDEN",
    );
    await expectError(
      stranger.mutation(api.tools.removeAsAdmin, { toolId }),
      "FORBIDDEN",
    );
    await expectError(
      stranger.mutation(api.users.setTrustedLender, { userId, trusted: true }),
      "FORBIDDEN",
    );
  });

  test("admins can remove any listing, view all loans and mark trusted lenders", async () => {
    const admin = await signInAsAdmin(t);
    await requestLoan(borrower, toolId);
    const loans = await admin.query(api.loans.listAll, firstPage);
    expect(loans.page).toHaveLength(1);

    const members = await admin.query(api.users.listMembers, {});
    const lena = members.find((member) => member.name === "Lena E.")!;
    await admin.mutation(api.users.setTrustedLender, {
      userId: lena._id,
      trusted: true,
    });
    const [tool] = await borrower.query(api.tools.list, { today });
    expect(tool.ownerIsTrusted).toBe(true);

    await admin.mutation(api.tools.removeAsAdmin, { toolId });
    expect(await borrower.query(api.tools.list, { today })).toEqual([]);
  });

  test("admins get to the oldest loan, however many came after it", async () => {
    const admin = await signInAsAdmin(t);
    const oldest = await requestLoan(borrower, toolId);
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...loan } = (await ctx.db.get(
        "loans",
        oldest,
      ))!;
      for (let i = 0; i < 120; i++) await ctx.db.insert("loans", loan);
    });

    const ids: Id<"loans">[] = [];
    let cursor: string | null = null;
    let isDone = false;
    while (!isDone) {
      const loans: FunctionReturnType<typeof api.loans.listAll> =
        await admin.query(api.loans.listAll, {
          paginationOpts: { numItems: 50, cursor },
        });
      ids.push(...loans.page.map((loan) => loan._id));
      cursor = loans.continueCursor;
      isDone = loans.isDone;
    }
    expect(new Set(ids).size).toBe(121);
    expect(ids.at(-1)).toBe(oldest);
  });

  test("being an admin does not allow acting on other people's loans", async () => {
    const admin = await signInAsAdmin(t);
    const loanId = await requestLoan(borrower, toolId);
    await expectError(
      admin.mutation(api.loans.approve, { loanId }),
      "NOT_FOUND",
    );
  });
});

describe("a session whose email", () => {
  const CASES = [
    ["is missing", { email: undefined }, "INVALID"],
    ["may not be verified", { emailVerified: undefined }, "INVALID"],
    ["is not verified", { emailVerified: false }, "FORBIDDEN"],
  ] as const;

  const signInWith = (name: string, claims: object) =>
    t.withIdentity({
      tokenIdentifier: `clerk|${name}`,
      name,
      email: "victim@example.com",
      emailVerified: true,
      ...claims,
    });

  test.each(CASES)("%s gets no profile", async (_, claims, code) => {
    const mallory = signInWith("Mallory", claims);
    await expectError(mallory.mutation(api.users.syncProfile, {}), code);
    await expectError(mallory.query(api.users.me, {}), code);
  });

  test.each(CASES)("%s cannot use an old profile", async (_, claims, code) => {
    await signInAsAdmin(t);
    const member = signInWith("Lena", claims);
    await expectError(member.query(api.tools.list, { today }), code);
    await expectError(member.query(api.loans.listIncoming, {}), code);
    await expectError(member.mutation(api.tools.create, DRILL), code);

    const admin = signInWith("Ada", claims);
    await expectError(admin.query(api.users.listMembers, {}), code);
    await expectError(
      admin.mutation(api.tools.removeAsAdmin, { toolId }),
      code,
    );

    // Verified again, everything is as it was. Visitors never noticed.
    expect(await signInWith("Ada", {}).query(api.users.me, {})).toEqual({
      role: "admin",
    });
    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
  });
});
