/**
 * The endpoints n8n calls. Every route goes through `signedRoute`, which
 * verifies the HMAC signature before the body is even parsed.
 */
import { parse } from "convex-helpers/validators";
import { httpRouter } from "convex/server";
import { v, type Validator } from "convex/values";
import { internal } from "./_generated/api";
import { env, httpAction, type ActionCtx } from "./_generated/server";
import { OVERDUE_REMINDERS } from "./automation";
import { getToday } from "./lib/dates";
import { isAuthenticRequest } from "./lib/signature";

const MAX_BODY_CHARS = 10_000;

const http = httpRouter();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}

function signedRoute<Body>(route: {
  method: "GET" | "POST";
  path: string;
  body: Validator<Body, "required", string> | null;
  handle: (ctx: ActionCtx, body: Body) => Promise<unknown>;
}) {
  http.route({
    method: route.method,
    path: route.path,
    handler: httpAction(async (ctx, request) => {
      const text = await request.text();
      if (text.length > MAX_BODY_CHARS) {
        return json(413, { error: "body_too_large" });
      }
      const isAuthentic = await isAuthenticRequest(
        env.N8N_TO_CONVEX_SECRET,
        request,
        text,
        Date.now(),
      );
      // One answer for a missing, stale or wrong signature.
      if (!isAuthentic) return json(401, { error: "invalid_signature" });

      let body = undefined as Body;
      if (route.body) {
        try {
          body = parse(route.body, JSON.parse(text)) as Body;
        } catch {
          return json(400, { error: "invalid_body" });
        }
      }
      return json(200, await route.handle(ctx, body));
    }),
  });
}

signedRoute({
  method: "GET",
  path: "/automation/overdue-loans",
  body: null,
  handle: async (ctx) => {
    await ctx.runMutation(internal.automation.recordHeartbeat, {
      workflow: OVERDUE_REMINDERS,
    });
    const loans = await ctx.runQuery(internal.reminders.listDue, {
      today: getToday(),
    });
    return { loans };
  },
});

signedRoute({
  method: "POST",
  path: "/automation/reminders/claim",
  body: v.object({ loanId: v.string(), runId: v.string() }),
  handle: (ctx, body) => ctx.runMutation(internal.reminders.claim, body),
});

signedRoute({
  method: "POST",
  path: "/automation/notifications/claim",
  body: v.object({ notificationId: v.string(), runId: v.string() }),
  handle: (ctx, body) => ctx.runMutation(internal.notifications.claim, body),
});

signedRoute({
  method: "POST",
  path: "/automation/notifications/result",
  body: v.object({
    notificationId: v.string(),
    runId: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  }),
  handle: (ctx, body) =>
    ctx.runMutation(internal.notifications.recordResult, body),
});

signedRoute({
  method: "POST",
  path: "/automation/workflow-errors",
  body: v.object({
    reportId: v.string(),
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.string(),
    message: v.string(),
  }),
  handle: (ctx, body) =>
    ctx.runMutation(internal.automation.recordWorkflowError, body),
});

export default http;
