import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts"],
    env: {
      CLERK_JWT_ISSUER_DOMAIN: "https://test.clerk.accounts.dev",
      N8N_WEBHOOK_URL: "http://n8n.test/webhook/borrow-request-notifications",
      CONVEX_TO_N8N_SECRET: "test-secret-convex-to-n8n-0123456789",
      N8N_TO_CONVEX_SECRET: "test-secret-n8n-to-convex-0123456789",
    },
  },
});
