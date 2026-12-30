import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { ConvexError } from "convex/values";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { backend } from "@/test/backend";
import { type Loan, sampleLoan, sampleTool, type Tool } from "@/test/samples";
import { Overview } from "./bench/overview";
import { Board } from "./board";
import { Toaster } from "./ui/toaster";

const DRILL = sampleTool({ name: "Cordless drill" });
const SAW = sampleTool({
  name: "Circular saw",
  availability: { status: "on_loan", dueBack: "2026-06-18" },
  bookedRanges: [{ startDate: "2026-06-14", endDate: "2026-06-18" }],
});
const TENT = sampleTool({ name: "Tent", category: "camping" });

let tools: Tool[];
let mine: Loan[];
let incoming: Loan[];

beforeEach(() => {
  tools = [DRILL, SAW, TENT];
  mine = [];
  incoming = [];
  backend.answer("users:me", () => ({ role: "user" }));
  backend.answer("tools:list", ({ category, onlyAvailable }) =>
    tools.filter(
      (tool) =>
        (!category || tool.category === category) &&
        (!onlyAvailable || tool.availability.status === "available"),
    ),
  );
  backend.answer(
    "tools:get",
    ({ toolId }) => tools.find((tool) => tool._id === toolId) ?? null,
  );
  backend.answer("tools:listMine", () => tools.filter((tool) => tool.isMine));
  backend.answer("loans:listMine", () => mine);
  backend.answer("loans:listIncoming", () => incoming);
  window.history.replaceState(null, "", "/tools");
});

function renderBoard() {
  render(
    <>
      <Board>
        <Overview />
      </Board>
      <Toaster />
    </>,
  );
  return userEvent.setup();
}

const wall = () => within(screen.getByRole("list", { name: "Tools" }));
const onWall = () =>
  wall()
    .queryAllByRole("button")
    .map((it) => it.textContent);
const peg = (name: string) =>
  wall().getByRole("button", { name: new RegExp(`^${name}`) });
const bench = () =>
  within(screen.getByRole("complementary", { name: "Your bench" }));
const day = (date: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="calendar-day"][data-value="${date}"]`,
  )!;

describe("the wall", () => {
  test("says of every tool whose it is or when it is back", () => {
    tools = [
      DRILL,
      SAW,
      sampleTool({ name: "Ladder", isMine: true }),
      sampleTool({
        name: "Pump",
        availability: { status: "on_loan", dueBack: "2026-06-12" },
      }),
      sampleTool({ name: "Mixer" }),
      sampleTool({
        name: "Washer",
        availability: { status: "on_loan", dueBack: "2026-06-16" },
      }),
    ];
    mine = [
      sampleLoan({ toolName: "Mixer" }),
      sampleLoan({
        toolName: "Washer",
        status: "approved",
        startDate: "2026-06-14",
        endDate: "2026-06-16",
      }),
      sampleLoan({ toolName: "Cordless drill", status: "returned" }),
    ];
    renderBoard();
    expect(onWall()).toEqual([
      "Cordless drill Available from Priya S.",
      "Circular saw Back Jun 18",
      "Ladder Your tool",
      "Pump Late",
      "Mixer You asked",
      "Washer You have it",
    ]);
  });

  test("filters narrow it and stay in the URL", async () => {
    const user = renderBoard();
    await user.click(screen.getByRole("radio", { name: "Camping" }));
    expect(onWall()).toHaveLength(1);
    expect(window.location.search).toBe("?category=camping");

    await user.click(screen.getByRole("radio", { name: "Power tools" }));
    screen.getByRole("switch", { name: "Available now" }).focus();
    await user.keyboard(" ");
    expect(onWall()).toEqual(["Cordless drill Available from Priya S."]);
    expect(window.location.search).toBe("?category=power_tools&available=now");
    expect(
      bench()
        .getByRole("link", { name: "See all my requests" })
        .getAttribute("href"),
    ).toBe("/requests?category=power_tools&available=now");
  });

  test("offers a way back when nothing matches", async () => {
    window.history.replaceState(null, "", "/tools?category=kitchen");
    const user = renderBoard();
    expect(screen.getByText("No tools match these filters")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show all tools" }));
    expect(onWall()).toHaveLength(3);
    expect(window.location.search).toBe("");
    expect(document.activeElement).toBe(
      screen.getByRole("list", { name: "Tools" }),
    );
  });

  test("loads more on request, and looks for matches on every page", async () => {
    tools = Array.from({ length: 70 }, (_, index) =>
      sampleTool({ name: `Pump ${index}` }),
    );
    tools.push(TENT);
    const user = renderBoard();
    expect(onWall()).toHaveLength(60);
    await user.click(screen.getByRole("button", { name: "Show more tools" }));
    expect(onWall()).toHaveLength(71);
    expect(
      screen.queryByRole("button", { name: "Show more tools" }),
    ).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Camping" }));
    expect(onWall()).toEqual(["Tent Available from Priya S."]);
  });

  test("ignores a filter that does not exist", () => {
    window.history.replaceState(null, "", "/tools?category=toString");
    renderBoard();
    expect(onWall()).toHaveLength(3);
  });
});

describe("a picked tool", () => {
  test("lies on the bench, and the focus follows it there and back", async () => {
    const user = renderBoard();
    await user.click(peg("Tent"));
    const title = bench().getByRole("heading", { name: "Tent" });
    expect(document.activeElement).toBe(title);
    expect(window.location.search).toBe(`?tool=${TENT._id}`);
    expect(bench().getByText("On the wall, ready to borrow")).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Back to your bench" }),
    );
    expect(bench().getByRole("heading", { name: "Your bench" })).toBeTruthy();
    expect(document.activeElement).toBe(peg("Tent"));
    expect(window.location.search).toBe("");
  });

  test("opens from a link, without taking the focus", () => {
    window.history.replaceState(null, "", `/tools?tool=${TENT._id}`);
    renderBoard();
    expect(bench().getByRole("heading", { name: "Tent" })).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
  });

  test("opens even if the wall has not loaded that far", () => {
    tools = Array.from({ length: 60 }, (_, index) =>
      sampleTool({ name: `Pump ${index}` }),
    );
    tools.push(TENT);
    window.history.replaceState(null, "", `/tools?tool=${TENT._id}`);
    renderBoard();
    expect(onWall()).toHaveLength(60);
    expect(bench().getByRole("heading", { name: "Tent" })).toBeTruthy();
  });

  test("works with the keyboard alone", async () => {
    const user = renderBoard();
    peg("Tent").focus();
    await user.keyboard("{Enter}");
    expect(peg("Tent").getAttribute("aria-pressed")).toBe("true");
    screen.getByRole("button", { name: "Back to your bench" }).focus();
    await user.keyboard(" ");
    expect(document.activeElement).toBe(peg("Tent"));

    screen.getByRole("button", { name: "Close your bench" }).focus();
    await user.keyboard("{Enter}");
    expect(window.location.search).toBe("?bench=closed");
  });

  test("that is no longer listed says so", () => {
    window.history.replaceState(null, "", "/tools?tool=gone");
    renderBoard();
    expect(
      bench().getByRole("heading", { name: "This tool is gone" }),
    ).toBeTruthy();
  });

  test("offers owners no way to ask themselves", () => {
    tools = [sampleTool({ name: "Ladder", isMine: true })];
    window.history.replaceState(null, "", "/tools?tool=Ladder");
    renderBoard();
    expect(bench().queryByRole("form")).toBeNull();
    expect(bench().getByRole("button", { name: "Edit Ladder" })).toBeTruthy();
    expect(bench().getByRole("button", { name: "Delete Ladder" })).toBeTruthy();
  });

  test("of my own shows who asked, and who an answer turns down", async () => {
    tools = [sampleTool({ name: "Ladder", isMine: true })];
    incoming = [
      sampleLoan({ toolName: "Ladder" }),
      sampleLoan({
        _id: "rival" as Loan["_id"],
        toolName: "Ladder",
        otherParty: { name: "Ben O.", isTrustedLender: false, email: null },
      }),
      sampleLoan({ toolName: "Tent" }),
    ];
    window.history.replaceState(null, "", "/tools?tool=Ladder");
    const user = renderBoard();
    expect(bench().getAllByText(/would like it/)).toHaveLength(2);
    await user.click(
      bench().getByRole("button", { name: "Lend it Ladder, Mia L." }),
    );
    expect(
      within(screen.getByRole("group", { name: "Lend it to Mia?" })).getByText(
        /Ben asked for some of the same days and will be told no/,
      ),
    ).toBeTruthy();
  });

  test.each([
    ["requested", {}, "Priya has your request", false],
    [
      "approved and with me",
      { status: "approved", startDate: "2026-06-14", endDate: "2026-06-18" },
      "You have this until Jun 18",
      true,
    ],
    [
      "late",
      { status: "approved", startDate: "2026-06-10", endDate: "2026-06-13" },
      "This was due back Jun 13",
      false,
    ],
    [
      "held up by the loan before",
      {
        status: "approved",
        startDate: "2026-06-14",
        endDate: "2026-06-14",
        pickup: "blocked",
      },
      "This is not back yet",
      true,
    ],
  ] as const)("%s: says so", (_, state, title, canAskAgain) => {
    mine = [
      sampleLoan({
        toolName: "Tent",
        otherParty: {
          name: "Priya S.",
          isTrustedLender: false,
          email: "priya@example.com",
        },
        ...state,
      }),
    ];
    window.history.replaceState(null, "", `/tools?tool=${TENT._id}`);
    renderBoard();
    expect(bench().getByText(title)).toBeTruthy();
    expect(bench().queryByRole("form") !== null).toBe(canAskAgain);
  });
});

describe("when a neighbor takes away what has the focus", () => {
  const focusedText = () => document.activeElement?.textContent;

  test("a picked tool: the news gets it", async () => {
    const user = renderBoard();
    await user.click(peg("Tent"));
    act(() => {
      tools = [DRILL];
      backend.refresh();
    });
    await waitFor(() => expect(focusedText()).toBe("This tool is gone"));
  });

  test("a request: the bench gets it", async () => {
    incoming = [sampleLoan({ toolName: "Ladder" })];
    renderBoard();
    bench().getByRole("button", { name: "Lend it Ladder, Mia L." }).focus();
    act(() => {
      incoming = [];
      backend.refresh();
    });
    await waitFor(() => expect(focusedText()).toBe("Your bench"));
  });

  test("a tool on the wall: the wall gets it", async () => {
    renderBoard();
    peg("Tent").focus();
    act(() => {
      tools = [DRILL];
      backend.refresh();
    });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("list", { name: "Tools" }),
      ),
    );
  });
});

describe("asking for a tool", () => {
  async function pick(name: string) {
    const user = renderBoard();
    await user.click(peg(name));
    return { user, form: within(screen.getByRole("form")) };
  }

  test("sends the picked days, then shows the request in place", async () => {
    const { user, form } = await pick("Cordless drill");
    await user.click(day("2026-06-20"));
    expect(form.getByText("From Jun 20. Now pick the last day")).toBeTruthy();
    await user.click(day("2026-06-22"));
    expect(form.getByText("Jun 20 to Jun 22, 3 days")).toBeTruthy();

    const request = backend.mutation("loans:request");
    request.mockImplementation(async () => {
      mine = [
        sampleLoan({
          toolName: "Cordless drill",
          otherParty: { name: "Priya S.", isTrustedLender: false, email: null },
        }),
      ];
      backend.refresh();
    });
    await user.click(form.getByRole("button", { name: "Ask Priya for it" }));
    expect(request).toHaveBeenCalledExactlyOnceWith({
      toolId: DRILL._id,
      startDate: "2026-06-20",
      endDate: "2026-06-22",
    });
    const note = await bench().findByText("Priya has your request");
    await waitFor(() =>
      expect(document.activeElement?.contains(note)).toBe(true),
    );
    expect(document.activeElement).not.toBe(document.body);
    expect(bench().queryByRole("form")).toBeNull();
    expect(peg("Cordless drill").textContent).toContain("You asked");
  });

  test("says which days are missing before sending anything", async () => {
    const { user, form } = await pick("Cordless drill");
    const send = form.getByRole("button", { name: "Ask Priya for it" });
    await user.click(send);
    expect(form.getByRole("alert").textContent).toContain(
      "Pick the first and last day",
    );
    await user.click(day("2026-06-20"));
    await user.click(send);
    expect(form.getByRole("alert").textContent).toContain(
      "Pick the last day too",
    );
    expect(backend.mutation("loans:request")).not.toHaveBeenCalled();
  });

  test("blocks days that are booked or in the past", async () => {
    await pick("Circular saw");
    expect(day("2026-06-18").getAttribute("aria-disabled")).toBe("true");
    expect(day("2026-06-18").hasAttribute("data-unavailable")).toBe(true);
    expect(day("2026-06-19").hasAttribute("data-unavailable")).toBe(false);
    expect(day("2026-06-13").getAttribute("aria-disabled")).toBe("true");
  });

  test("scrolls through every month that can be booked", async () => {
    const { user } = await pick("Cordless drill");
    const grids = screen.getAllByRole("grid", { hidden: true });
    expect(grids).toHaveLength(8);
    expect(grids[0]!.getAttribute("aria-label")).toBe("June 2026");
    expect(grids[7]!.getAttribute("aria-label")).toBe("January 2027");

    // jsdom has no layout, so this stands in for it.
    const months = document.querySelector<HTMLElement>(".months")!;
    Object.defineProperty(months, "clientWidth", { value: 350 });
    const scrollTo = vi.fn<(to: { left: number }) => void>();
    Object.assign(months, { scrollTo });
    const arriveAt = (left: number) =>
      fireEvent.scroll(months, { target: { scrollLeft: left } });
    const next = screen.getByRole("button", { name: "Next month" });
    const previous = screen.getByRole("button", { name: "Previous month" });
    const title = (name: string) => screen.queryByText(name, { selector: "p" });

    expect(previous.getAttribute("aria-disabled")).toBe("true");
    await user.dblClick(next);
    expect(scrollTo.mock.calls).toEqual([[{ left: 350 }], [{ left: 700 }]]);
    arriveAt(700);
    expect(title("August 2026")).toBeTruthy();

    await user.click(previous);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 350 });
    arriveAt(7 * 350);
    expect(title("January 2027")).toBeTruthy();
    expect(next.getAttribute("aria-disabled")).toBe("true");
  });

  test("lets a loan that starts on the last possible day run its full length", async () => {
    const { user, form } = await pick("Cordless drill");
    const isOff = (date: string) =>
      day(date).getAttribute("aria-disabled") === "true";
    // 180 days ahead, and 29 more after that.
    expect([isOff("2026-12-12"), isOff("2026-12-13")]).toEqual([false, true]);
    await user.click(day("2026-12-13"));
    expect(form.queryByText(/^From/)).toBeNull();

    await user.click(day("2026-12-12"));
    expect([isOff("2027-01-10"), isOff("2027-01-11")]).toEqual([false, true]);
    await user.click(day("2027-01-10"));
    expect(form.getByText("Dec 12 to Jan 10, 30 days")).toBeTruthy();
    expect(day("2027-01-10").hasAttribute("data-range-end")).toBe(true);
    // The picked days don't look unavailable, and the keyboard stays with them.
    expect([isOff("2027-01-10"), isOff("2027-01-11")]).toEqual([false, true]);
    expect(document.activeElement).toBe(day("2027-01-10"));

    await user.click(day("2027-01-05"));
    expect(form.getByRole("alert").textContent).toBe(
      "Loans can start up to 180 days ahead.",
    );
    expect(form.getByText("Dec 12 to Jan 10, 30 days")).toBeTruthy();

    await user.click(form.getByRole("button", { name: "Ask Priya for it" }));
    expect(backend.mutation("loans:request")).toHaveBeenCalledExactlyOnceWith({
      toolId: DRILL._id,
      startDate: "2026-12-12",
      endDate: "2027-01-10",
    });
  });

  test("lets one arrow key lead into the next month", async () => {
    const { user } = await pick("Cordless drill");
    day("2026-06-30").focus();
    await user.keyboard("{Enter}{ArrowRight}");
    expect(document.activeElement).toBe(day("2026-07-01"));
    await user.keyboard("{Enter}");
    expect(screen.getByText("Jun 30 to Jul 1, 2 days")).toBeTruthy();
  });

  test("keeps the picked days and explains when the server refuses", async () => {
    const message = "The tool is already booked on those dates.";
    backend
      .mutation("loans:request")
      .mockRejectedValue(new ConvexError({ code: "CONFLICT", message }));
    const { user, form } = await pick("Cordless drill");
    await user.click(day("2026-06-20"));
    await user.click(day("2026-06-20"));
    await user.click(form.getByRole("button", { name: "Ask Priya for it" }));
    expect((await form.findByRole("alert")).textContent).toBe(message);
    expect(form.getByText("Jun 20, 1 day")).toBeTruthy();
  });
});

describe("the bench", () => {
  test("puts what is late first, and counts what waits for me", () => {
    mine = [
      sampleLoan({
        toolName: "Tent",
        status: "approved",
        startDate: "2026-06-10",
        endDate: "2026-06-13",
        otherParty: {
          name: "Priya S.",
          isTrustedLender: false,
          email: "priya@example.com",
        },
      }),
    ];
    incoming = [sampleLoan({ toolName: "Ladder" })];
    renderBoard();
    expect(bench().getByText(/was due back 2 days ago/)).toBeTruthy();
    expect(
      bench().getByRole("heading", { name: "Mia L. would like your Ladder" }),
    ).toBeTruthy();
    expect(
      bench().getByRole("button", { name: "Your bench 2 waiting for you" }),
    ).toBeTruthy();
  });

  test("opens and closes from its handle on small screens", async () => {
    const user = renderBoard();
    const handle = () =>
      bench().getByRole("button", { name: /^(Your bench|Back to the wall)$/ });
    expect(handle().getAttribute("aria-expanded")).toBe("false");
    handle().focus();
    await user.keyboard("{Enter}");
    expect(window.location.search).toBe("?bench=open");
    expect(handle().textContent).toContain("Back to the wall");
    expect(handle().getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{Enter}");
    expect(window.location.search).toBe("");
  });

  test("does not call someone late who never got the tool", () => {
    mine = (["blocked", "missed"] as const).map((pickup) =>
      sampleLoan({
        toolName: `Tent ${pickup}`,
        status: "approved",
        startDate: "2026-06-13",
        endDate: "2026-06-13",
        pickup,
      }),
    );
    renderBoard();
    expect(bench().queryByText(/was due back/)).toBeNull();
    expect(bench().queryByText(/waiting for you/)).toBeNull();
    expect(bench().getAllByText("Not handed over")).toHaveLength(2);
  });

  test("leads to every view, also when there is nothing in it yet", () => {
    renderBoard();
    const links = bench()
      .getAllByRole("link")
      .map((it) => [it.textContent, it.getAttribute("href")]);
    expect(links).toEqual([
      ["See all incoming requests", "/incoming"],
      ["See all my requests", "/requests"],
      ["See all my listings", "/listings"],
    ]);
  });
});

describe("closing the bench", () => {
  const closer = () => bench().queryByRole("button", { name: /^Close/ });
  const opener = () =>
    within(screen.getByRole("banner")).queryByRole("button", {
      name: /^Your bench/,
    });

  test("leaves a button in the header that brings it back", async () => {
    incoming = [sampleLoan({ toolName: "Ladder" })];
    window.history.replaceState(null, "", "/tools?category=camping");
    const user = renderBoard();
    expect(opener()).toBeNull();

    await user.click(closer()!);
    expect(window.location.search).toBe("?category=camping&bench=closed");
    expect(closer()).toBeNull();
    expect(opener()?.textContent).toBe("Your bench 1 waiting for you");
    expect(document.activeElement).toBe(opener());

    await user.click(opener()!);
    expect(window.location.search).toBe("?category=camping");
    expect(opener()).toBeNull();
    expect(document.activeElement).toBe(
      bench().getByRole("heading", { name: "Your bench" }),
    );
  });

  test("also puts a picked tool back", async () => {
    const user = renderBoard();
    await user.click(peg("Tent"));
    await user.click(closer()!);
    expect(window.location.search).toBe("?bench=closed");
    expect(document.activeElement).toBe(peg("Tent"));
  });

  test("lasts, but a picked tool still opens it", async () => {
    window.history.replaceState(null, "", "/tools?bench=closed");
    const user = renderBoard();
    await user.click(peg("Tent"));
    expect(opener()).toBeNull();
    expect(bench().getByRole("heading", { name: "Tent" })).toBeTruthy();

    await user.click(peg("Tent"));
    expect(opener()).toBeTruthy();

    await user.click(peg("Tent"));
    await user.click(
      screen.getByRole("button", { name: "Back to your bench" }),
    );
    expect(opener()).toBeNull();
    expect(window.location.search).toBe("");
  });

  test("leads from another view back to the wall", () => {
    window.history.replaceState(null, "", "/requests?category=camping");
    renderBoard();
    expect(
      bench()
        .getByRole("link", { name: "Close your bench" })
        .getAttribute("href"),
    ).toBe("/tools?category=camping&bench=closed");
  });
});

test("an agent can find and use every control", async () => {
  const agent = createAgent();
  renderBoard();
  const parts = agent
    .snapshot()
    .filter((part) => !part.offPage && part.component !== "more");
  expect(parts.filter((part) => !part.label)).toEqual([]);

  const result = await agent.act({
    steps: [
      { ref: "Filter by category", action: "setValue", args: ["Camping"] },
      { ref: "Available now", action: "setChecked", args: [true] },
    ],
  });
  expect(result.error).toBeUndefined();
  await waitFor(() => expect(onWall()).toHaveLength(1));
});
