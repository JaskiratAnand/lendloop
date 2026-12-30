import { LOAN_STATUSES, type Party } from "@convex/lib/loanRules";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvexError } from "convex/values";
import { describe, expect, test } from "vitest";
import { backend } from "@/test/backend";
import { type Loan, sampleLoan } from "@/test/samples";
import { Toaster } from "../ui/toaster";
import { BenchView } from "./bench";
import { MyLoans } from "./my-loans";

const WAITING = sampleLoan({ toolName: "Mixer" });
const ON_LOAN = sampleLoan({
  toolName: "Saw",
  status: "approved",
  startDate: "2026-06-14",
  endDate: "2026-06-18",
});
const UPCOMING = sampleLoan({ toolName: "Tent", status: "approved" });
const OVERDUE = sampleLoan({
  toolName: "Washer",
  status: "approved",
  startDate: "2026-06-10",
  endDate: "2026-06-13",
});
const RETURNED = sampleLoan({ toolName: "Pump", status: "returned" });

function renderLoans(loans: Loan[], party: Party) {
  backend.answer(
    party === "lender" ? "loans:listIncoming" : "loans:listMine",
    () => loans,
  );
  render(
    <>
      <BenchView title="Loans">
        <MyLoans party={party} empty={null} />
      </BenchView>
      <Toaster />
    </>,
  );
  return userEvent.setup();
}

const headings = (level: number) =>
  screen.getAllByRole("heading", { level }).map((it) => it.textContent);
/** Leaves out what is folded away, which jsdom does not hide by itself. */
const buttons = () =>
  screen
    .queryAllByRole("button")
    .filter((it) => !it.closest("[inert]"))
    .map((it) => it.textContent);

test("what needs doing comes first", () => {
  renderLoans([RETURNED, UPCOMING, WAITING, OVERDUE], "lender");
  expect(headings(3)).toEqual([
    "Waiting for your answer 1",
    "Current and upcoming 2",
    "Past 1",
  ]);
  expect(headings(4)).toEqual([
    "Mia L. would like your Mixer",
    "Washer",
    "Tent",
    "Pump",
  ]);
  expect(screen.getByText("Overdue by 2 days")).toBeTruthy();
});

test.each(["lender", "borrower"] as const)(
  "every loan of a %s is in exactly one group",
  (party) => {
    renderLoans(
      LOAN_STATUSES.map((status) => sampleLoan({ toolName: status, status })),
      party,
    );
    for (const status of LOAN_STATUSES) {
      expect(
        screen.getAllByRole("heading", { level: 4, name: new RegExp(status) }),
      ).toHaveLength(1);
    }
  },
);

const ALL = [WAITING, ON_LOAN, UPCOMING, OVERDUE, RETURNED];

test("borrowers can only take back what has not started", () => {
  renderLoans(ALL, "borrower");
  expect(buttons()).toEqual([
    "Cancel loan Tent, Mia L.",
    "Take it back Mixer, Mia L.",
  ]);
});

test("lenders answer, and say when a tool is back", () => {
  renderLoans(ALL, "lender");
  expect(buttons()).toEqual([
    "Lend it Mixer, Mia L.",
    "Not this time Mixer, Mia L.",
    "It's back Washer, Mia L.",
    "It's back Saw, Mia L.",
    "Cancel loan Tent, Mia L.",
  ]);
});

describe("a loan that was held up by the one before", () => {
  const heldUp = (pickup: Loan["pickup"], endDate = "2026-06-13") =>
    sampleLoan({
      toolName: "Drill",
      status: "approved",
      startDate: "2026-06-13",
      endDate,
      pickup,
    });

  test.each([
    [heldUp("blocked"), ["Never handed over Drill, Mia L."]],
    [
      heldUp("missed"),
      ["It's back Drill, Mia L.", "Never handed over Drill, Mia L."],
    ],
    [
      heldUp("delayed", "2026-06-20"),
      ["It's back Drill, Mia L.", "Never handed over Drill, Mia L."],
    ],
  ])("can be closed by the lender: %o", (loan, expected) => {
    renderLoans([loan], "lender");
    expect(buttons()).toEqual(expected);
  });

  test("cannot be closed by the borrower", () => {
    renderLoans(
      [heldUp("blocked"), { ...heldUp("missed"), _id: "2" as Loan["_id"] }],
      "borrower",
    );
    expect(buttons()).toEqual([]);
  });
});

describe("every action asks first, then does what it says", () => {
  test.each([
    [WAITING, "Lend it", "Yes, lend it", "loans:approve"],
    [WAITING, "Not this time", "Yes, say no", "loans:decline"],
    [ON_LOAN, "It's back", "Yes, it is back", "loans:markReturned"],
    [UPCOMING, "Cancel loan", "Yes, cancel it", "loans:cancel"],
    [
      { ...ON_LOAN, pickup: "blocked" },
      "Never handed over",
      "Yes, cancel it",
      "loans:cancel",
    ],
  ] as const)("%o: %s", async (loan, label, confirmLabel, name) => {
    const user = renderLoans([loan], "lender");
    const opener = screen.getByRole("button", {
      name: `${label} ${loan.toolName}, Mia L.`,
    });

    await user.click(opener);
    expect(buttons()).toEqual([confirmLabel, "Go back"]);
    expect(document.activeElement?.getAttribute("role")).toBe("group");
    await user.click(screen.getByRole("button", { name: "Go back" }));
    expect(document.activeElement).toBe(opener);
    expect(backend.mutation(name)).not.toHaveBeenCalled();

    await user.click(opener);
    await user.click(screen.getByRole("button", { name: confirmLabel }));
    expect(backend.mutation(name)).toHaveBeenCalledExactlyOnceWith({
      loanId: loan._id,
    });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { level: 2 }),
      ),
    );
  });
});

test("approving names everyone who will be told no", async () => {
  const from = (name: string, overrides: Partial<Loan>) =>
    sampleLoan({
      ...overrides,
      _id: name as Loan["_id"],
      toolName: "Mixer",
      otherParty: { name, isTrustedLender: false, email: null },
    });
  const user = renderLoans(
    [
      from("Mia L.", {}),
      from("Ben O.", { startDate: "2026-06-22", endDate: "2026-06-25" }),
      from("Sam P.", { startDate: "2026-06-23", endDate: "2026-06-25" }),
    ],
    "lender",
  );
  await user.click(
    screen.getByRole("button", { name: "Lend it Mixer, Mia L." }),
  );
  const panel = screen.getByRole("group", { name: "Lend it to Mia?" });
  expect(panel.textContent).toContain(
    "Ben asked for some of the same days and will be told no.",
  );
  expect(panel.textContent).not.toContain("Sam");
});

test("a refused action keeps the question open and says why", async () => {
  const message = "That is not possible for this request anymore.";
  backend
    .mutation("loans:decline")
    .mockRejectedValueOnce(new ConvexError({ code: "CONFLICT", message }));
  const user = renderLoans([WAITING], "lender");
  await user.click(screen.getByRole("button", { name: /^Not this time/ }));
  await user.click(screen.getByRole("button", { name: "Yes, say no" }));
  const panel = within(screen.getByRole("group", { name: "Say no to Mia?" }));
  expect((await panel.findByRole("alert")).textContent).toBe(message);
  expect(buttons()).toEqual(["Yes, say no", "Go back"]);
});

test("the newest email shows, older ones on request", async () => {
  const entry = { status: "sent", at: Date.parse("2026-06-15T11:00:00Z") };
  const activity = [
    { ...entry, _id: "2", kind: "request_approved", recipient: "borrower" },
    { ...entry, _id: "1", kind: "request_created", recipient: "lender" },
  ] as Loan["activity"];
  const user = renderLoans([{ ...UPCOMING, activity }], "lender");
  expect(
    screen.getByText("Approval email sent to the borrower 1 hour ago"),
  ).toBeTruthy();
  const older = "Request email sent to you 1 hour ago";
  expect(screen.queryByText(older)).toBeNull();
  await user.click(screen.getByRole("button", { name: /1 earlier email/ }));
  expect(screen.getByText(older)).toBeTruthy();
});

test("the log explains an email that was no longer true", () => {
  const entry = { status: "superseded", at: Date.now(), recipient: "lender" };
  renderLoans(
    [
      {
        ...RETURNED,
        activity: [{ ...entry, _id: "1", kind: "request_created" }],
      } as Loan,
      {
        ...OVERDUE,
        activity: [
          {
            ...entry,
            _id: "2",
            kind: "overdue_reminder",
            recipient: "borrower",
          },
        ],
      } as Loan,
    ],
    "lender",
  );
  expect(
    screen.getByText(
      "Request email to you was not sent, because the loan changed first",
    ),
  ).toBeTruthy();
  expect(
    screen.getByText("Reminder to the borrower could not be delivered"),
  ).toBeTruthy();
});
