import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { backend } from "@/test/backend";
import { PublicWall } from "./public-wall";

const openSignIn = vi.hoisted(() => vi.fn<() => void>());
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isSignedIn: false }),
  useClerk: () => ({ openSignIn }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn<() => void>() }),
}));

type Tools = React.ComponentProps<typeof PublicWall>["firstTools"];
const TENT: Tools[number] = { name: "Tent", category: "camping" };

/** `live` is what the browser loads. Without it, that is still on its way. */
function show(firstTools: Tools, live?: Tools) {
  backend.answer("tools:listPublic", () => live);
  render(
    <PublicWall firstTools={firstTools}>
      <h1>Headline</h1>
    </PublicWall>,
  );
}

test("visitors see the tools and are asked to sign in", async () => {
  show([TENT]);
  expect(screen.getByRole("button", { name: "Tent Camping" })).toBeTruthy();

  await userEvent.click(
    screen.getByRole("button", { name: "Sign in to lend or borrow" }),
  );
  expect(openSignIn).toHaveBeenCalledOnce();
});

test("an empty wall does not claim that there are tools", () => {
  show([], []);
  expect(screen.getByText(/^Nothing is free to borrow today\./)).toBeTruthy();
  expect(screen.queryByText(/ready to borrow/)).toBeNull();
});

test("visitors get to every tool", async () => {
  show(
    [TENT],
    Array.from({ length: 70 }, () => TENT),
  );
  const tents = () => screen.getAllByRole("button", { name: "Tent Camping" });
  expect(tents()).toHaveLength(60);
  await userEvent.click(
    screen.getByRole("button", { name: "Show more tools" }),
  );
  expect(tents()).toHaveLength(70);
  expect(screen.queryByRole("button", { name: "Show more tools" })).toBeNull();
});
