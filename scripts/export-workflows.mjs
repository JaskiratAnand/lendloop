#!/usr/bin/env node
/**
 * Saves the workflows from the running n8n container to n8n/workflows, without
 * instance-specific fields. Refuses to write anything that contains a secret.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const DIRECTORY = "n8n/workflows";

const inContainer = (...args) =>
  execFileSync("docker", ["compose", "exec", "-T", "n8n", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 50 * 1024 * 1024,
  });

const OUTPUT = "/tmp/lendloop-workflows.json";
inContainer("n8n", "export:workflow", "--all", `--output=${OUTPUT}`);
const exported = new Map(
  JSON.parse(inContainer("cat", OUTPUT)).map((workflow) => [
    workflow.id,
    workflow,
  ]),
);

const secrets = Object.entries(
  parseEnv(readFileSync("n8n/credentials.env", "utf8")),
).filter(([name, value]) => /SECRET|PASSWORD/.test(name) && value);

for (const file of readdirSync(DIRECTORY)) {
  const path = `${DIRECTORY}/${file}`;
  const { id } = JSON.parse(readFileSync(path, "utf8"));
  const workflow = exported.get(id);
  if (!workflow) throw new Error(`${file}: workflow ${id} is not in n8n.`);

  const { name, active, nodes, connections, settings } = workflow;
  const json = JSON.stringify(
    { id, name, active, nodes, connections, settings, pinData: {} },
    null,
    2,
  );
  for (const [secretName, value] of secrets) {
    if (json.includes(value)) {
      throw new Error(
        `${file} contains ${secretName}. Use a credential instead.`,
      );
    }
  }
  writeFileSync(path, `${json}\n`);
  console.log(`✔ ${path}`);
}
