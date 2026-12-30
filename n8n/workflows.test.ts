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

// Anyone can post to the webhook. If that failed the run, each request would
// email the operator.
test("a request without a readable body is refused, not reported", () => {
  const { nodes, connections } = workflows.find(
    (it) => it.id === "lendloopNotifications",
  );
  const read = nodes.find(
    (node: { name: string }) => node.name === "Read raw body",
  );
  expect(read.onError).toBe("continueErrorOutput");
  expect(connections[read.name].main[1][0].node).toBe("Respond 401");
});

// n8n retries a step for all of its items. With more than one loan per step, one
// bad address would send everyone else the same reminder again.
test("reminders are claimed, sent and reported one loan at a time", () => {
  const { nodes, connections } = workflows.find(
    (it) => it.id === "lendloopReminders",
  );
  const loop = nodes.find(
    (node: { type: string }) => node.type === "n8n-nodes-base.splitInBatches",
  );
  expect(loop.parameters.batchSize).toBe(1);

  const next = (name: string, output = 0): string =>
    connections[name].main[output][0].node;
  expect(next("One item per loan")).toBe(loop.name);
  expect(next(loop.name, 1)).toBe("Claim reminder");
  expect(next("Claimed?", 1)).toBe(loop.name);
  expect(next("Report sent")).toBe(loop.name);
  expect(next(next("Report failure"))).toBe(loop.name);
});

test("reminders run on a daily schedule", () => {
  const reminders = workflows.find((it) => it.id === "lendloopReminders");
  const types = reminders.nodes.map((node: { type: string }) => node.type);
  expect(types).toContain("n8n-nodes-base.scheduleTrigger");
});
