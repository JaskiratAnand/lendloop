"use client";

import { api } from "@convex/_generated/api";
import { toast } from "@ui-sdk/react/toast";
import { useMutation, useQuery } from "convex/react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { formatAgo } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { useSubmit } from "@/lib/use-submit";
import { Button } from "../ui/button";
import { ErrorMessage, ListSkeleton } from "../ui/feedback";

/** The reminder workflow runs daily, so more than a day of silence is a problem. */
const REMINDERS_STALE_AFTER_MS = 26 * 60 * 60 * 1000;

const KIND_LABELS = {
  request_created: "New request",
  request_approved: "Approval",
  request_declined: "Decline",
  request_cancelled: "Cancellation",
  loan_returned: "Return confirmation",
  overdue_reminder: "Overdue reminder",
};

export function AutomationHealth() {
  const now = useNow();
  const health = useQuery(api.automation.getHealth);
  const retryFailed = useMutation(api.notifications.retryFailed);
  const { submit, error } = useSubmit();

  if (health === undefined) return <ListSkeleton />;
  const { remindersLastRanAt, failedNotifications, workflowErrors } = health;
  const isStale =
    remindersLastRanAt === null ||
    now - remindersLastRanAt > REMINDERS_STALE_AFTER_MS;

  return (
    <div className="space-y-10">
      <p
        className={`flex items-start gap-3 rounded-md px-4 py-3 text-sm ${
          isStale ? "bg-danger-soft text-danger" : "bg-panel text-board"
        }`}
      >
        {isStale ? (
          <TriangleAlert size={18} aria-hidden className="mt-px shrink-0" />
        ) : (
          <CircleCheck size={18} aria-hidden className="mt-px shrink-0" />
        )}
        {remindersLastRanAt === null
          ? "The overdue reminder workflow has never run. Check that n8n is running and the workflow is published."
          : isStale
            ? `The overdue reminder workflow last ran ${formatAgo(remindersLastRanAt, now)}. It should run every day, so check n8n.`
            : `The overdue reminder workflow last ran ${formatAgo(remindersLastRanAt, now)}.`}
      </p>

      <section>
        <h2 className="mb-2 text-lg font-extrabold">
          Emails that were not delivered
        </h2>
        <ErrorMessage message={error} />
        {failedNotifications.length === 0 ? (
          <p className="text-sm text-muted">
            None. Failed emails are listed here.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {failedNotifications.map((notification) => (
              <li
                key={notification._id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-bold">
                    {KIND_LABELS[notification.kind]}: {notification.toolName}
                  </p>
                  <p className="text-sm wrap-break-word text-muted">
                    {notification.lastError},{" "}
                    {formatAgo(notification.createdAt, now)}
                  </p>
                </div>
                {notification.canRetry ? (
                  <Button
                    onClick={() =>
                      submit(async () => {
                        await retryFailed({ notificationId: notification._id });
                        toast.success("The email is on its way again");
                      })
                    }
                  >
                    <span>
                      Send again{" "}
                      <span className="sr-only">
                        {KIND_LABELS[notification.kind]},{" "}
                        {notification.toolName}
                      </span>
                    </span>
                  </Button>
                ) : (
                  <p className="text-sm text-muted">Retried by the next run</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-extrabold">Failed n8n runs</h2>
        {workflowErrors.length === 0 ? (
          <p className="text-sm text-muted">
            None. The n8n error workflow reports failures here.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {workflowErrors.map((run) => (
              <li key={run._id} className="py-4">
                <p className="font-bold">{run.workflowName}</p>
                <p className="text-sm wrap-break-word text-muted">
                  {run.message} At step &ldquo;{run.nodeName}&rdquo;, execution{" "}
                  {run.executionId}, {formatAgo(run.at, now)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
