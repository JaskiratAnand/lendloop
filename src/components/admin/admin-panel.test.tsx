import type { Id } from "@convex/_generated/dataModel";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test } from "vitest";
import { backend } from "@/test/backend";
import { sampleLoan, sampleTool } from "@/test/samples";
import { AdminPanel } from "./admin-panel";

let role: "admin" | "user";

beforeEach(() => {
  role = "admin";
  const members = ["Priya S.", "Ben O."].map((name) => ({
    _id: name as Id<"users">,
    name,
    role: "user",
    trustedLender: name === "Priya S.",
    listingCount: 1,
  }));
  backend.answer("users:me", () => ({ role }));
  backend.answer("users:listMembers", () => members);
  backend.answer("loans:listAll", () => []);
  backend.answer("tools:list", () => []);
  backend.answer("automation:getHealth", () => ({
    remindersLastRanAt: null,
    failedNotifications: [],
    workflowErrors: [],
  }));
});

test("the section is in the URL and arrow keys move between them", async () => {
  window.history.replaceState(null, "", "/admin?section=members");
  render(<AdminPanel />);
  const user = userEvent.setup();
  const members = screen.getByRole("tab", { name: "Members" });
  expect(members.getAttribute("aria-selected")).toBe("true");
  members.focus();
  await user.keyboard("{ArrowRight}");
  expect(window.location.search).toBe("?section=automation");
  expect(screen.getByText(/has never run/)).toBeTruthy();
});

test("trust is a switch per member, by keyboard too", async () => {
  window.history.replaceState(null, "", "/admin?section=members");
  render(<AdminPanel />);
  const user = userEvent.setup();
  for (const [name, isTrusted] of [
    ["Priya S.", true],
    ["Ben O.", false],
  ] as const) {
    const toggle = screen.getByRole("switch", {
      name: `Trusted Lender ${name}`,
    });
    expect(toggle.getAttribute("aria-checked")).toBe(String(isTrusted));
    toggle.focus();
    await user.keyboard(" ");
    expect(backend.mutation("users:setTrustedLender")).toHaveBeenLastCalledWith(
      { userId: name, trusted: !isTrusted },
    );
  }
});

test("older loans load on request, until every loan is there", async () => {
  const loans = Array.from({ length: 60 }, (_, index) => ({
    ...sampleLoan({ _id: `loan ${index}` as Id<"loans"> }),
    lenderName: "Priya S.",
    borrowerName: "Ben O.",
  }));
  backend.answer("loans:listAll", () => loans);
  window.history.replaceState(null, "", "/admin?section=loans");
  render(<AdminPanel />);
  expect(screen.getAllByRole("listitem")).toHaveLength(50);

  const more = screen.getByRole("button", { name: "Show older loans" });
  await userEvent.setup().click(more);
  expect(screen.getAllByRole("listitem")).toHaveLength(60);
  expect(more.isConnected).toBe(false);
});

test("older listings and members load on request too", async () => {
  const user = userEvent.setup();
  backend.answer("tools:list", () =>
    Array.from({ length: 51 }, (_, index) =>
      sampleTool({ name: `Tool ${index}` }),
    ),
  );
  backend.answer("users:listMembers", () =>
    Array.from({ length: 51 }, (_, index) => ({
      _id: `user ${index}`,
      name: `Neighbor ${index}`,
      role: "user",
      trustedLender: false,
      listingCount: 0,
    })),
  );
  window.history.replaceState(null, "", "/admin?section=listings");
  render(<AdminPanel />);
  await user.click(screen.getByRole("button", { name: "Show older listings" }));
  expect(screen.getByRole("button", { name: "Remove Tool 50" })).toBeTruthy();

  await user.click(screen.getByRole("tab", { name: "Members" }));
  await user.click(screen.getByRole("button", { name: "Show older members" }));
  await user.click(
    screen.getByRole("switch", { name: "Trusted Lender Neighbor 50" }),
  );
  expect(backend.mutation("users:setTrustedLender")).toHaveBeenCalledWith({
    userId: "user 50",
    trusted: true,
  });
});

test("everyone else is told that the page is not for them", () => {
  role = "user";
  render(<AdminPanel />);
  expect(screen.getByText("This page is for admins")).toBeTruthy();
  expect(screen.queryByRole("tab")).toBeNull();
});

test("an agent finds the sections and the switches by name", () => {
  window.history.replaceState(null, "", "/admin?section=members");
  const agent = createAgent();
  render(<AdminPanel />);
  // "closed" is not a control: it lists the sections that are not open.
  const parts = agent
    .snapshot()
    .filter((part) => !part.offPage && part.component !== "closed");
  expect(parts.filter((part) => !part.label)).toEqual([]);
  expect(parts.map((part) => part.label)).toEqual(
    expect.arrayContaining([
      "Admin sections",
      "Trusted Lender Priya S.",
      "Trusted Lender Ben O.",
    ]),
  );
});
