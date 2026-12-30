#!/usr/bin/env node
/**
 * One-time local setup. Safe to run again: existing secrets are kept.
 *
 *  1. Generates the signing secrets and n8n's encryption key.
 *  2. Writes them to git-ignored env files that docker-compose reads.
 *  3. Gives the Convex deployment the environment variables it needs.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const APP_ENV = ".env.local";
const N8N_ENV = "n8n/n8n.env";
const CREDENTIALS_ENV = "n8n/credentials.env";

const readEnv = (path) =>
  existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
const newSecret = () => randomBytes(32).toString("hex");

function writeEnv(path, comment, values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  writeFileSync(path, `# ${comment}\n${lines.join("\n")}\n`, { mode: 0o600 });
  console.log(`✔ ${path}`);
}

function convex(args, input) {
  const result = spawnSync("pnpm", ["exec", "convex", ...args], {
    input,
    encoding: "utf8",
    // Without input, Convex may ask questions. Hidden, they look like a freeze.
    stdio: input ? "pipe" : "inherit",
  });
  if (result.status !== 0) {
    if (input) console.error(result.stdout + result.stderr);
    process.exit(1);
  }
}

/** A Clerk publishable key is "pk_test_" + base64("<frontend-api-host>$"). */
function issuerFromPublishableKey(key) {
  const host = Buffer.from(key.replace(/^pk_(test|live)_/, ""), "base64")
    .toString()
    .replace(/\$$/, "");
  if (!/^[a-z0-9.-]+$/i.test(host)) {
    console.error(
      `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY in ${APP_ENV} looks wrong.`,
    );
    process.exit(1);
  }
  return `https://${host}`;
}

const n8n = readEnv(N8N_ENV);
const credentials = {
  CONVEX_TO_N8N_SECRET: newSecret(),
  N8N_TO_CONVEX_SECRET: newSecret(),
  SMTP_HOST: "mailpit",
  SMTP_PORT: "1025",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  SMTP_SECURE: "false",
  ...readEnv(CREDENTIALS_ENV),
};

writeEnv(N8N_ENV, "Read by the n8n container.", {
  N8N_ENCRYPTION_KEY: n8n.N8N_ENCRYPTION_KEY ?? newSecret(),
});
writeEnv(
  CREDENTIALS_ENV,
  "Read once by the n8n-import container, which stores them as encrypted n8n credentials.",
  credentials,
);

const publishableKey =
  readEnv(APP_ENV).NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
const convexEnv = {
  N8N_WEBHOOK_URL: "http://127.0.0.1:5678/webhook/borrow-request-notifications",
  CONVEX_TO_N8N_SECRET: credentials.CONVEX_TO_N8N_SECRET,
  N8N_TO_CONVEX_SECRET: credentials.N8N_TO_CONVEX_SECRET,
  CLERK_JWT_ISSUER_DOMAIN: publishableKey
    ? issuerFromPublishableKey(publishableKey)
    : "https://clerk-is-not-configured.invalid",
};

convex(["init"]);
// Piped through stdin, so the secrets never appear in the process list.
convex(
  ["env", "set", "--force"],
  Object.entries(convexEnv)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n"),
);
console.log("✔ Convex environment variables");

if (!publishableKey) {
  console.warn(
    `\n! Clerk is not configured, so nobody can sign in yet.\n` +
      `  Add the Clerk keys to ${APP_ENV} and run "pnpm run setup" again.`,
  );
}
