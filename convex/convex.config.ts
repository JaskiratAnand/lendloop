import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declaring these here gives us a typed `env` and makes deploys fail early when
// one is missing, instead of failing at the first notification.
const app = defineApp({
  env: {
    /** Clerk Frontend API URL, e.g. https://verb-noun-00.clerk.accounts.dev */
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    /** Production URL of the n8n "Borrow request notifications" webhook. */
    N8N_WEBHOOK_URL: v.string(),
    /** Signs Convex -> n8n webhooks. */
    CONVEX_TO_N8N_SECRET: v.string(),
    /** Verifies n8n -> Convex requests. Deliberately a different key. */
    N8N_TO_CONVEX_SECRET: v.string(),
  },
});

app.use(rateLimiter);

export default app;
