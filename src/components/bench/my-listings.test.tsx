import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { ConvexError } from "convex/values";
import { beforeEach, expect, test } from "vitest";
import { backend } from "@/test/backend";
import { sampleTool, type Tool } from "@/test/samples";
import { MyListings } from "./my-listings";
import { Toaster } from "../ui/toaster";

const LADDER = sampleTool({ name: "Ladder", category: "other" });
let tools: Tool[];

beforeEach(() => {
  tools = [LADDER];
  backend.answer("tools:listMine", () => tools);
});

function renderPage() {
  render(
    <>
      <MyListings />
      <Toaster />
    </>,
  );
  return userEvent.setup();
}

async function choose(
  user: ReturnType<typeof userEvent.setup>,
  field: string,
  option: string,
) {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
}

test("lists a new tool with everything that was filled in", async () => {
  const user = renderPage();
  await user.click(screen.getByRole("button", { name: "List a tool" }));
  await user.type(screen.getByLabelText("Name"), "Wheelbarrow");
  await choose(user, "Category", "Garden");
  await choose(user, "Condition", "Well used");
  await user.type(screen.getByLabelText("Short description"), "Flat tire.");
  await user.click(screen.getByRole("button", { name: "List tool" }));

  expect(backend.mutation("tools:create")).toHaveBeenCalledExactlyOnceWith({
    name: "Wheelbarrow",
    category: "garden",
    condition: "well_used",
    description: "Flat tire.",
  });
  expect(await screen.findByText("Wheelbarrow is on the wall")).toBeTruthy();
});

test("names every field that is still empty", async () => {
  const user = renderPage();
  await user.click(screen.getByRole("button", { name: "List a tool" }));
  await user.click(screen.getByRole("button", { name: "List tool" }));
  for (const message of [
    "Give the tool a name.",
    "Pick a category.",
    "Pick a condition.",
    "Add a short description.",
  ]) {
    expect(await screen.findByText(message)).toBeTruthy();
  }
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));
  expect(backend.mutation("tools:create")).not.toHaveBeenCalled();
});

test("editing starts from the current values, and Cancel changes nothing", async () => {
  const user = renderPage();
  await user.click(screen.getByRole("button", { name: "Edit Ladder" }));
  const name = screen.getByLabelText<HTMLInputElement>("Name");
  expect(name.value).toBe("Ladder");
  await user.clear(name);
  await user.type(name, "Long ladder");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(backend.mutation("tools:update")).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Edit Ladder" }));
  await user.type(screen.getByLabelText("Name"), " 3 m", {
    initialSelectionStart: 6,
  });
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(backend.mutation("tools:update")).toHaveBeenCalledExactlyOnceWith({
    toolId: LADDER._id,
    name: "Ladder 3 m",
    category: "other",
    condition: "good",
    description: LADDER.description,
  });
});

test("deleting asks first, and stays open when the server refuses", async () => {
  const user = renderPage();
  const trigger = screen.getByRole("button", { name: "Delete Ladder" });
  await user.click(trigger);
  await user.click(await screen.findByRole("button", { name: "Go back" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(document.activeElement).toBe(trigger);
  expect(backend.mutation("tools:remove")).not.toHaveBeenCalled();

  const message = "This tool has an active or upcoming loan.";
  backend
    .mutation("tools:remove")
    .mockRejectedValueOnce(new ConvexError({ code: "CONFLICT", message }));
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Delete listing" }));
  const dialog = screen.getByRole("alertdialog");
  expect((await within(dialog).findByRole("alert")).textContent).toBe(message);

  backend.mutation("tools:remove").mockImplementation(async () => {
    tools = [];
    backend.refresh();
  });
  await user.click(screen.getByRole("button", { name: "Delete listing" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(backend.mutation("tools:remove")).toHaveBeenLastCalledWith({
    toolId: LADDER._id,
  });
  // The row is gone, and its button with it.
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "My listings" }),
    ),
  );
});

test("the empty page offers the first step", () => {
  tools = [];
  renderPage();
  expect(screen.getAllByRole("button", { name: "List a tool" })).toHaveLength(
    1,
  );
});

test("an agent needs a person's yes to delete", async () => {
  let isApproved = false;
  const agent = createAgent({ allow: (step) => !step.confirm || isApproved });
  renderPage();
  const remove = () =>
    agent.act({
      steps: [
        { ref: "Delete Ladder", action: "press", args: ["Delete listing"] },
      ],
    });

  expect((await remove()).ok).toBe(false);
  expect(backend.mutation("tools:remove")).not.toHaveBeenCalled();
  isApproved = true;
  expect((await remove()).error).toBeUndefined();
  expect(backend.mutation("tools:remove")).toHaveBeenCalledOnce();
});
