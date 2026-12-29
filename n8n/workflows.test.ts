import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const FOLDER = new URL("./workflows/", import.meta.url);
const workflows = readdirSync(FOLDER).map((file) =>
  JSON.parse(readFileSync(new URL(file, FOLDER), "utf8")),
);

test.each(["lendloopNotifications", "lendloopReminders"])(
  "%s reports its failures to the error workflow",
  (id) => {
    const workflow = workflows.find((it) => it.id === id);
    expect(workflow.active).toBe(true);
    expect(workflow.settings.errorWorkflow).toBe("lendloopErrors");
  },
);

test("reminders run on a daily schedule", () => {
  const reminders = workflows.find((it) => it.id === "lendloopReminders");
  const types = reminders.nodes.map((node: { type: string }) => node.type);
  expect(types).toContain("n8n-nodes-base.scheduleTrigger");
});
