import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { sign } from "./lib/signature";
import { CLAIM_LEASE_MS, MAX_ATTEMPTS } from "./notifications";
import {
  callFromN8n,
  createBackend,
  DRILL,
  expectError,
  getNotifications,
  inDays,
  insertLoan,
  listTools,
  mockN8n,
  NOW,
  requestLoan,
  signIn,
  signInAsAdmin,
  today,
  type Backend,
  type SignedInUser,
} from "./testing.helpers";

let t: Backend;
let lender: SignedInUser;
let borrower: SignedInUser;
let toolId: Id<"tools">;

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => {});
  t = createBackend();
  lender = await signIn(t, "Lena");
  borrower = await signIn(t, "Ben");
  toolId = await lender.mutation(api.tools.create, DRILL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const accepted = () => new Response(null, { status: 202 });

/** Lets minutes pass one by one, so each attempt finishes before the next. */
async function letMinutesPass(minutes: number) {
  for (let i = 0; i < minutes; i++) {
    vi.advanceTimersByTime(60 * 1000);
    await t.finishInProgressScheduledFunctions();
  }
}

type Webhook = { kind: string; [field: string]: unknown };
const webhooks = (n8n: ReturnType<typeof mockN8n>): Webhook[] =>
  n8n.mock.calls.map(([, init]) => JSON.parse(init.body as string));

describe("webhooks to n8n", () => {
  test("carry only the fields that each email uses", async () => {
    const n8n = mockN8n(accepted);
    const ask = () => requestLoan(borrower, toolId, today, inDays(2));

    await lender.mutation(api.loans.decline, { loanId: await ask() });
    await letMinutesPass(2);
    await borrower.mutation(api.loans.cancel, { loanId: await ask() });
    await letMinutesPass(2);
    const loanId = await ask();
    await letMinutesPass(2);
    await lender.mutation(api.loans.approve, { loanId });
    await letMinutesPass(2);
    await lender.mutation(api.loans.markReturned, { loanId });
    await letMinutesPass(2);

    const sent = Object.fromEntries(
      webhooks(n8n).map(({ kind, notificationId, ...fields }) => {
        expect(notificationId).toEqual(expect.any(String));
        return [kind, fields];
      }),
    );
    const toLender = {
      recipient: { email: "lena@example.com", firstName: "Lena" },
      toolName: "Drill",
    };
    const toBorrower = {
      recipient: { email: "ben@example.com", firstName: "Ben" },
      toolName: "Drill",
    };
    const dates = { startDate: today, endDate: inDays(2) };
    expect(sent).toEqual({
      request_created: { ...toLender, otherPartyName: "Ben E.", ...dates },
      request_approved: { ...toBorrower, otherPartyName: "Lena E.", ...dates },
      request_declined: { ...toBorrower, ...dates },
      request_cancelled: { ...toLender, otherPartyName: "Ben E.", ...dates },
      loan_returned: { ...toBorrower, otherPartyName: "Lena E." },
    });
  });

  test("are signed over the body as it is sent", async () => {
    const n8n = mockN8n(accepted);
    await requestLoan(borrower, toolId, today, inDays(2));
    await letMinutesPass(2);

    const [url, init] = n8n.mock.calls[0];
    expect(url).toBe(process.env.N8N_WEBHOOK_URL);

    const body = init.body as string;
    const headers = init.headers as Record<string, string>;
    expect(headers["x-lendloop-signature"]).toBe(
      await sign(
        process.env.CONVEX_TO_N8N_SECRET!,
        `${headers["x-lendloop-timestamp"]}.${body}`,
      ),
    );
  });

  test.each([
    ["approve", "request_approved"],
    ["decline", "request_declined"],
  ] as const)(
    "tell the borrower when the lender chooses %s",
    async (action, kind) => {
      const n8n = mockN8n(accepted);
      const loanId = await requestLoan(borrower, toolId);
      await lender.mutation(api.loans[action], { loanId });
      await letMinutesPass(2);

      const sent = n8n.mock.calls.map(([, init]) =>
        JSON.parse(init.body as string),
      );
      expect(sent).toContainEqual(
        expect.objectContaining({
          kind,
          recipient: { email: "ben@example.com", firstName: "Ben" },
        }),
      );
    },
  );

  test("are retried until n8n confirms, then stop", async () => {
    let calls = 0;
    const n8n = mockN8n(async () => {
      calls++;
      if (calls < 3) return new Response(null, { status: 503 });
      const [{ _id }] = await getNotifications(t);
      await t.mutation(internal.notifications.recordResult, {
        notificationId: _id,
        runId: "run-1",
        status: "sent",
      });
      return accepted();
    });
    await requestLoan(borrower, toolId);
    await letMinutesPass(180);

    expect(n8n).toHaveBeenCalledTimes(3);
    expect(await getNotifications(t)).toMatchObject([{ status: "sent" }]);
  });

  test("end up visible as failed when n8n accepts but never confirms", async () => {
    const n8n = mockN8n(accepted);
    await requestLoan(borrower, toolId);
    await letMinutesPass(180);

    expect(n8n).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(await getNotifications(t)).toMatchObject([
      { status: "failed", lastError: "n8n never confirmed delivery" },
    ]);
  });
});

describe("an email that the loan has overtaken", () => {
  const down = () => new Response(null, { status: 503 });
  const byKind = async (kind: string) =>
    (await getNotifications(t)).find((it) => it.kind === kind)!;
  const claim = async (notificationId: string) =>
    (
      await callFromN8n(t, "POST", "/automation/notifications/claim", {
        notificationId,
        runId: "run-1",
      })
    ).json();
  const report = (notificationId: string, status: "sent" | "failed") =>
    callFromN8n(t, "POST", "/automation/notifications/result", {
      notificationId,
      runId: "run-1",
      status,
    });

  test("is not sent by the next retry", async () => {
    mockN8n(down);
    const loanId = await requestLoan(borrower, toolId);
    await letMinutesPass(2);
    await borrower.mutation(api.loans.cancel, { loanId });

    const n8n = mockN8n(accepted);
    await letMinutesPass(180);
    expect(new Set(webhooks(n8n).map(({ kind }) => kind))).toEqual(
      new Set(["request_cancelled"]),
    );
    const { _id, status } = await byKind("request_created");
    expect(status).toBe("superseded");
    expect(await claim(_id)).toEqual({ claimed: false, reason: "superseded" });
  });

  test("is not sent if it was an approval, and the tool is back", async () => {
    const loanId = await requestLoan(borrower, toolId);
    await letMinutesPass(2);
    mockN8n(down);
    await lender.mutation(api.loans.approve, { loanId });
    await letMinutesPass(2);
    await lender.mutation(api.loans.markReturned, { loanId });

    const n8n = mockN8n(accepted);
    await letMinutesPass(180);
    expect(new Set(webhooks(n8n).map(({ kind }) => kind))).toEqual(
      new Set(["loan_returned"]),
    );
  });

  test("cannot be claimed, even if n8n already knew about it", async () => {
    mockN8n(accepted);
    const loanId = await requestLoan(borrower, toolId);
    await letMinutesPass(2);
    const { _id } = await byKind("request_created");
    await lender.mutation(api.loans.decline, { loanId });
    expect(await claim(_id)).toEqual({ claimed: false, reason: "superseded" });
  });

  test.each([
    ["failed", "superseded"],
    ["sent", "sent"],
  ] as const)(
    "keeps its result if it was being sent: %s",
    async (result, status) => {
      mockN8n(accepted);
      const loanId = await requestLoan(borrower, toolId);
      await letMinutesPass(2);
      const { _id } = await byKind("request_created");
      expect(await claim(_id)).toMatchObject({ claimed: true });
      await borrower.mutation(api.loans.cancel, { loanId });
      await report(_id, result);
      await letMinutesPass(180);
      expect(await byKind("request_created")).toMatchObject({ status });
    },
  );

  test("is dropped when n8n never says how sending it went", async () => {
    mockN8n(accepted);
    const loanId = await requestLoan(borrower, toolId);
    await letMinutesPass(2);
    const { _id } = await byKind("request_created");
    await claim(_id);
    await borrower.mutation(api.loans.cancel, { loanId });
    await letMinutesPass(20);
    expect(await byKind("request_created")).toMatchObject({
      status: "superseded",
    });
  });

  test("leaves the admin page and cannot be sent again from it", async () => {
    const admin = await signInAsAdmin(t);
    const failed = async () =>
      (await admin.query(api.automation.getHealth, {})).failedNotifications;
    mockN8n(down);
    const loanId = await requestLoan(borrower, toolId);
    await letMinutesPass(180);
    const [{ _id, canRetry }] = await failed();
    expect(canRetry).toBe(true);

    await borrower.mutation(api.loans.cancel, { loanId });
    expect(await failed()).toEqual([]);
    await expectError(
      admin.mutation(api.notifications.retryFailed, { notificationId: _id }),
      "CONFLICT",
    );
  });

  test("while a request that still waits can be sent again", async () => {
    const admin = await signInAsAdmin(t);
    mockN8n(down);
    await requestLoan(borrower, toolId);
    await letMinutesPass(180);
    const { _id } = await byKind("request_created");
    const n8n = mockN8n(accepted);
    await admin.mutation(api.notifications.retryFailed, {
      notificationId: _id,
    });
    await letMinutesPass(2);
    expect(webhooks(n8n)).toMatchObject([{ kind: "request_created" }]);
    expect(await claim(_id)).toMatchObject({ claimed: true });
  });
});

describe("requests from n8n", () => {
  const PATH = "/automation/overdue-loans";
  const nowSeconds = NOW / 1000;

  test("are accepted with a valid signature", async () => {
    expect((await callFromN8n(t, "GET", PATH)).status).toBe(200);
  });

  test.each([
    ["the wrong secret", { secret: "wrong-secret-0123456789-0123456789" }],
    [
      "the other direction's secret",
      { secret: "test-secret-convex-to-n8n-0123456789" },
    ],
    ["an old timestamp", { timestamp: nowSeconds - 600 }],
    ["a future timestamp", { timestamp: nowSeconds + 600 }],
    [
      "a signature for another path",
      { signedPath: "/automation/workflow-errors" },
    ],
  ])("are rejected with %s", async (_, tamper) => {
    const response = await callFromN8n(t, "GET", PATH, undefined, tamper);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "invalid_signature" });
  });

  test("are rejected without a signature", async () => {
    expect((await t.fetch(PATH, { method: "GET" })).status).toBe(401);
  });

  test("get a 400 for a malformed body", async () => {
    const response = await callFromN8n(
      t,
      "POST",
      "/automation/notifications/result",
      { status: "maybe" },
    );
    expect(response.status).toBe(400);
  });
});

describe("overdue reminders", () => {
  let loanId: Id<"loans">;

  const claim = async (runId: string) =>
    (
      await callFromN8n(t, "POST", "/automation/reminders/claim", {
        loanId,
        runId,
      })
    ).json();
  const report = async (
    notificationId: string,
    runId: string,
    status: "sent" | "failed",
  ) =>
    (
      await callFromN8n(t, "POST", "/automation/notifications/result", {
        notificationId,
        runId,
        status,
        error: status === "failed" ? "550 rejected ben@example.com" : undefined,
      })
    ).json();
  const listDue = async () =>
    (await (await callFromN8n(t, "GET", "/automation/overdue-loans")).json())
      .loans;
  const reminders = async () =>
    (await getNotifications(t)).filter((n) => n.kind === "overdue_reminder");

  beforeEach(async () => {
    mockN8n(accepted);
    loanId = await requestLoan(borrower, toolId);
    await lender.mutation(api.loans.approve, { loanId });
    vi.setSystemTime(NOW + 3 * 24 * 60 * 60 * 1000);
  });

  test("list overdue loans with only the fields the email needs", async () => {
    expect(await listDue()).toEqual([
      {
        loanId,
        recipient: { email: "ben@example.com", firstName: "Ben" },
        toolName: "Drill",
        dueDate: today,
        daysOverdue: 3,
      },
    ]);
  });

  test("go out once per day, however often the workflow runs", async () => {
    const { notificationId } = await claim("run-1");
    expect(await claim("run-2")).toEqual({
      claimed: false,
      reason: "in_progress",
    });
    expect(await report(notificationId, "run-1", "sent")).toEqual({
      recorded: true,
    });
    expect(await report(notificationId, "run-1", "sent")).toEqual({
      recorded: false,
    });
    expect(await claim("run-2")).toEqual({
      claimed: false,
      reason: "already_sent",
    });
    expect(await listDue()).toEqual([]);
    expect(await reminders()).toHaveLength(1);

    vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    expect(await listDue()).toHaveLength(1);
    expect(await claim("run-3")).toMatchObject({ claimed: true });
    expect(await reminders()).toHaveLength(2);
  });

  test("can be claimed again by the same run, or after the lease expires", async () => {
    const first = await claim("run-1");
    expect(await claim("run-1")).toEqual(first);
    vi.advanceTimersByTime(CLAIM_LEASE_MS + 1);
    expect(await claim("run-2")).toEqual(first);
  });

  test("a failed send is retried by the next run, without leaking the address", async () => {
    const { notificationId } = await claim("run-1");
    await report(notificationId, "run-1", "failed");
    expect(await reminders()).toMatchObject([
      { status: "failed", lastError: "550 rejected [email]" },
    ]);
    expect(await listDue()).toHaveLength(1);
    expect(await claim("run-2")).toMatchObject({ claimed: true });
  });

  describe("that fail", () => {
    let admin: SignedInUser;
    const nextDay = () => vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    const undelivered = async (kind = "overdue_reminder") =>
      (
        await admin.query(api.automation.getHealth, {})
      ).failedNotifications.filter((email) => email.kind === kind);
    const remind = async (status: "sent" | "failed") => {
      const { notificationId } = await claim("run");
      await report(notificationId, "run", status);
    };

    beforeEach(async () => {
      admin = await signInAsAdmin(t);
      await remind("failed");
    });

    test("stay visible until the next one goes out", async () => {
      nextDay();
      expect(await undelivered()).toHaveLength(1);
      await remind("failed");
      expect(await undelivered()).toHaveLength(1);
      nextDay();
      await remind("sent");
      expect(await undelivered()).toEqual([]);
    });

    test("no longer matter once the tool is back", async () => {
      await lender.mutation(api.loans.markReturned, { loanId });
      expect(await undelivered()).toEqual([]);
    });

    test("cannot hide a request email that needs sending again", async () => {
      await t.run(async (ctx) => {
        const approval = await ctx.db
          .query("notifications")
          .withIndex("by_dedupe_key", (q) =>
            q.eq("dedupeKey", `${loanId}:request_approved`),
          )
          .unique();
        await ctx.db.patch("notifications", approval!._id, {
          status: "failed",
        });
      });
      for (let day = 0; day < 25; day++) {
        nextDay();
        await remind("failed");
      }
      expect(await undelivered()).toHaveLength(1);
      expect(await undelivered("request_approved")).toMatchObject([
        { canRetry: true },
      ]);
      await remind("sent");
      expect(await undelivered()).toEqual([]);
      expect(await undelivered("request_approved")).toHaveLength(1);
    });

    test("cannot be hidden by newer ones that are settled", async () => {
      const outstanding = loanId;
      for (let i = 0; i < 20; i++) {
        const other = await lender.mutation(api.tools.create, DRILL);
        loanId = await insertLoan(t, other, {
          startDate: today,
          endDate: today,
          status: "approved",
        });
        await remind("failed");
        await lender.mutation(api.loans.markReturned, { loanId });
      }
      expect(await undelivered()).toHaveLength(1);
      // The loans still show that a reminder did not arrive.
      const [settled] = (await borrower.query(api.loans.listMine, {})).filter(
        (loan) => loan._id === loanId,
      );
      expect(settled.activity).toContainEqual(
        expect.objectContaining({
          kind: "overdue_reminder",
          status: "superseded",
        }),
      );

      loanId = outstanding;
      await remind("sent");
      expect(await undelivered()).toEqual([]);
    });

    test("stay visible while the next one is on its way", async () => {
      nextDay();
      await claim("run");
      expect(await undelivered()).toHaveLength(1);
    });
  });

  test("are not sent once the tool is back", async () => {
    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await listDue()).toEqual([]);
    expect(await claim("run-1")).toEqual({
      claimed: false,
      reason: "not_overdue",
    });
  });

  test("show up in the loan's activity", async () => {
    const { notificationId } = await claim("run-1");
    await report(notificationId, "run-1", "sent");
    const [loan] = await borrower.query(api.loans.listMine, {});
    expect(loan.activity[0]).toMatchObject({
      kind: "overdue_reminder",
      status: "sent",
      recipient: "borrower",
      at: Date.now(),
    });
  });
});

describe("when the borrower before is late", () => {
  const DAY = 24 * 60 * 60 * 1000;
  let carol: SignedInUser;
  /** Ben has the drill today, and Carol booked it from tomorrow. */
  let bens: Id<"loans">;
  let carols: Id<"loans">;

  const goToDay = (day: number) => vi.setSystemTime(NOW + day * DAY);
  const listDue = async () => {
    const response = await callFromN8n(t, "GET", "/automation/overdue-loans");
    const { loans } = (await response.json()) as {
      loans: { loanId: string }[];
    };
    return loans.map((loan) => loan.loanId);
  };
  const claimReminder = async (loanId: string) =>
    (
      await callFromN8n(t, "POST", "/automation/reminders/claim", {
        loanId,
        runId: "run-1",
      })
    ).json();
  const carolsLoan = async () =>
    (await carol.query(api.loans.listMine, {})).find(
      (loan) => loan._id === carols,
    )!;

  async function book(lastDay: number) {
    carols = await requestLoan(carol, toolId, inDays(1), inDays(lastDay));
    await lender.mutation(api.loans.approve, { loanId: carols });
  }

  beforeEach(async () => {
    mockN8n(accepted);
    carol = await signIn(t, "Carol");
    bens = await requestLoan(borrower, toolId);
    await lender.mutation(api.loans.approve, { loanId: bens });
  });

  test("only that borrower is reminded, and the lender can cancel the next loan", async () => {
    await book(1);
    goToDay(2);
    expect(await carolsLoan()).toMatchObject({ pickup: "blocked" });
    expect(await listDue()).toEqual([bens]);
    expect(await claimReminder(carols)).toEqual({
      claimed: false,
      reason: "not_overdue",
    });

    // Neither borrower can get out of it, and nothing came back from Carol.
    const { cancel, markReturned } = api.loans;
    await expectError(borrower.mutation(cancel, { loanId: bens }), "CONFLICT");
    await expectError(
      borrower.mutation(cancel, { loanId: carols }),
      "NOT_FOUND",
    );
    await expectError(carol.mutation(cancel, { loanId: carols }), "CONFLICT");
    await expectError(
      lender.mutation(markReturned, { loanId: carols }),
      "CONFLICT",
    );
    await expectError(lender.mutation(cancel, { loanId: bens }), "CONFLICT");

    expect((await carolsLoan()).otherParty.email).toBe("lena@example.com");
    await lender.mutation(cancel, { loanId: carols });
    expect(await carolsLoan()).toMatchObject({
      status: "cancelled",
      otherParty: { email: null },
    });
    const news = (await getNotifications(t)).at(-1)!;
    expect(news).toMatchObject({ kind: "request_cancelled", loanId: carols });
    const recipient = await t.run((ctx) =>
      ctx.db.get("users", news.recipientId),
    );
    expect(recipient!.name).toBe("Carol Example");
    expect(await listDue()).toEqual([bens]);
  });

  test("a missed loan is still known as one after the tool is back", async () => {
    await book(1);
    goToDay(2);
    await lender.mutation(api.loans.markReturned, { loanId: bens });
    expect(await carolsLoan()).toMatchObject({ pickup: "missed" });
    expect(await listDue()).toEqual([]);

    // The drill is home, so others can have it.
    const [tool] = await listTools(borrower);
    expect(tool.availability.status).toBe("available");
    await requestLoan(borrower, toolId, inDays(2));

    await expectError(
      carol.mutation(api.loans.cancel, { loanId: carols }),
      "CONFLICT",
    );
    await lender.mutation(api.loans.cancel, { loanId: carols });
    expect(await carolsLoan()).toMatchObject({ status: "cancelled" });
  });

  test("a late pickup is still possible, and then has to come back", async () => {
    await book(3);
    goToDay(2);
    await lender.mutation(api.loans.markReturned, { loanId: bens });
    expect(await carolsLoan()).toMatchObject({ pickup: "delayed" });
    goToDay(4);
    expect(await listDue()).toEqual([carols]);
    await lender.mutation(api.loans.markReturned, { loanId: carols });
  });

  test("everyone in line is held up, and freed one after the other", async () => {
    await book(1);
    const next = await requestLoan(borrower, toolId, inDays(2), inDays(5));
    await lender.mutation(api.loans.approve, { loanId: next });
    const pickup = async () =>
      (await borrower.query(api.loans.listMine, {})).find(
        (loan) => loan._id === next,
      )!.pickup;

    goToDay(3);
    expect(await pickup()).toBe("blocked");
    await lender.mutation(api.loans.markReturned, { loanId: bens });
    // Carol never got it, so her open loan is not in the way.
    expect(await carolsLoan()).toMatchObject({ pickup: "missed" });
    expect(await pickup()).toBe("delayed");
    goToDay(6);
    expect(await listDue()).toEqual([next]);
  });

  test("nothing changes for the next one if the tool is back in time", async () => {
    await book(1);
    await lender.mutation(api.loans.markReturned, { loanId: bens });
    goToDay(1);
    expect(await carolsLoan()).toMatchObject({ pickup: "clear" });
    await expectError(
      lender.mutation(api.loans.cancel, { loanId: carols }),
      "CONFLICT",
    );
    goToDay(2);
    expect(await listDue()).toEqual([carols]);
    await lender.mutation(api.loans.markReturned, { loanId: carols });
  });
});

test("workflow errors are stored once and shown to admins", async () => {
  const error = {
    reportId: "42-1",
    executionId: "42",
    workflowName: "Overdue reminders",
    nodeName: "Send email",
    message: "Mailbox ben@example.com unavailable",
  };
  for (let i = 0; i < 2; i++) {
    await callFromN8n(t, "POST", "/automation/workflow-errors", error);
  }

  const admin = await signInAsAdmin(t);
  const health = await admin.query(api.automation.getHealth, {});
  expect(health.workflowErrors).toMatchObject([
    { executionId: "42", message: "Mailbox [email] unavailable" },
  ]);
});
