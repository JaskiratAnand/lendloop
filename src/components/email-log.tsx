"use client";

import type { Party } from "@convex/lib/loanRules";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import { Mail } from "lucide-react";
import { formatAgo } from "@/lib/format";
import type { MyLoan } from "@/lib/use-live";

type Email = MyLoan["activity"][number];

const LABELS: Record<Email["kind"], string> = {
  request_created: "Request email",
  request_approved: "Approval email",
  request_declined: "Decline email",
  request_cancelled: "Cancellation email",
  loan_returned: "Return confirmation",
  overdue_reminder: "Reminder",
};

function describe(email: Email, viewer: Party | undefined, now: number) {
  const label = LABELS[email.kind];
  const recipient =
    email.recipient === viewer ? "you" : `the ${email.recipient}`;
  switch (email.status) {
    case "sent":
      return `${label} sent to ${recipient} ${formatAgo(email.at, now)}`;
    case "superseded":
      // A reminder only gets here after it failed. See convex/schema.ts.
      return email.kind === "overdue_reminder"
        ? `${label} to ${recipient} could not be delivered`
        : `${label} to ${recipient} was not sent, because the loan changed first`;
    case "failed":
      return `${label} to ${recipient} could not be delivered`;
    default:
      return `${label} to ${recipient} is on its way`;
  }
}

/** What the automation did for one loan. The newest email shows, the rest opens. */
export function EmailLog({
  emails,
  viewer,
  now,
}: {
  emails: Email[];
  /** Which side the reader is on. Admins are on neither. */
  viewer?: Party;
  now: number;
}) {
  const [latest, ...earlier] = emails;
  if (!latest) return null;
  const line = (email: Email) => (
    <p key={email._id} className="flex items-start gap-2 text-muted">
      <Mail size={14} aria-hidden className="mt-[3px] shrink-0" />
      {describe(email, viewer, now)}
    </p>
  );
  return (
    <div className="pt-1">
      {line(latest)}
      {earlier.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className="ml-[22px] min-h-7 gap-1 text-sm font-medium text-muted transition-colors duration-150 hover:text-ink">
            {earlier.length} earlier {earlier.length === 1 ? "email" : "emails"}
          </CollapsibleTrigger>
          <CollapsiblePanel className="h-(--collapsible-panel-height) space-y-1 overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0">
            {earlier.map(line)}
          </CollapsiblePanel>
        </Collapsible>
      )}
    </div>
  );
}
