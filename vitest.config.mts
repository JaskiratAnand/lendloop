import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const folder = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url)).replace(/\/$/, "");

export default defineConfig({
  test: {
    projects: [
      { test: { name: "n8n", include: ["n8n/**/*.test.ts"] } },
      {
        test: {
          name: "convex",
          environment: "edge-runtime",
          include: ["convex/**/*.test.ts"],
          env: {
            CLERK_JWT_ISSUER_DOMAIN: "https://test.clerk.accounts.dev",
            N8N_WEBHOOK_URL:
              "http://n8n.test/webhook/borrow-request-notifications",
            CONVEX_TO_N8N_SECRET: "test-secret-convex-to-n8n-0123456789",
            N8N_TO_CONVEX_SECRET: "test-secret-n8n-to-convex-0123456789",
          },
        },
      },
      {
        resolve: {
          alias: { "@convex": folder("./convex/"), "@": folder("./src/") },
        },
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["src/test/setup.ts"],
        },
      },
    ],
  },
});
