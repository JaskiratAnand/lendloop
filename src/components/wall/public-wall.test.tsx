import type { Preloaded } from "convex/react";
import type { api } from "@convex/_generated/api";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { PublicWall } from "./public-wall";

const openSignIn = vi.hoisted(() => vi.fn<() => void>());
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isSignedIn: false }),
  useClerk: () => ({ openSignIn }),
}));
vi.mock("convex/react", () => ({
  usePreloadedQuery: (tools: unknown) => tools,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn<() => void>() }),
}));

function show(tools: { name: string; category: string }[]) {
  render(
    <PublicWall
      preloaded={tools as unknown as Preloaded<typeof api.tools.listPublic>}
    >
      <h1>Headline</h1>
    </PublicWall>,
  );
}

test("visitors see the tools and are asked to sign in", async () => {
  show([{ name: "Tent", category: "camping" }]);
  expect(screen.getByRole("button", { name: "Tent Camping" })).toBeTruthy();

  await userEvent.click(
    screen.getByRole("button", { name: "Sign in to lend or borrow" }),
  );
  expect(openSignIn).toHaveBeenCalledOnce();
});

test("an empty wall does not claim that there are tools", () => {
  show([]);
  expect(screen.getByText(/^Nothing is free to borrow today\./)).toBeTruthy();
  expect(screen.queryByText(/ready to borrow/)).toBeNull();
});
