import type { api } from "@convex/_generated/api";
import { daysBetween } from "@convex/lib/dates";
import { isOverdue, type LoanStatus, type Party } from "@convex/lib/loanRules";
import type { FunctionReturnType } from "convex/server";
import { Bell } from "lucide-react";
import { formatAgo, formatRange } from "@/lib/format";
import { Badge, type Tone } from "./ui/badge";

type Loan = Pick<
  FunctionReturnType<typeof api.loans.listAll>[number],
  "toolName" | "startDate" | "endDate" | "status" | "activity"
>;
type Activity = Loan["activity"][number];

const STATUS: Record<LoanStatus, { label: string; tone: Tone }> = {
  requested: { label: "Waiting for answer", tone: "attention" },
  approved: { label: "Approved", tone: "ok" },
  declined: { label: "Declined", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  returned: { label: "Returned", tone: "neutral" },
};

function LoanStatusBadge({ loan, today }: { loan: Loan; today: string }) {
  if (isOverdue(loan, today)) {
    const days = daysBetween(loan.endDate, today);
    return (
      <Badge tone="danger">
        Overdue by {days} {days === 1 ? "day" : "days"}
      </Badge>
    );
  }
  const { label, tone } = STATUS[loan.status];
  return <Badge tone={tone}>{label}</Badge>;
}

const EMAILS: Record<Activity["kind"], string> = {
  request_created: "Request email",
  request_approved: "Approval email",
  request_declined: "Decline email",
  request_cancelled: "Cancellation email",
  loan_returned: "Return confirmation",
  overdue_reminder: "Reminder",
};

function describeActivity(
  activity: Activity,
  viewer: Party | undefined,
  now: number,
): string {
  const email = EMAILS[activity.kind];
  const recipient =
    activity.recipient === viewer ? "you" : `the ${activity.recipient}`;
  switch (activity.status) {
    case "sent":
      return `${email} sent to ${recipient} ${formatAgo(activity.at, now)}`;
    case "failed":
      return `${email} to ${recipient} could not be delivered`;
    default:
      return `${email} to ${recipient} is on its way`;
  }
}

/** One request or loan. `details` and `children` (actions) depend on the page. */
export function LoanRow({
  loan,
  viewer,
  today,
  now,
  details,
  children,
}: {
  loan: Loan;
  /** Which side the reader is on. Leave out for admins, who are on neither. */
  viewer?: Party;
  today: string;
  now: number;
  details: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-5">
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-semibold">{loan.toolName}</h2>
          <LoanStatusBadge loan={loan} today={today} />
        </div>
        <p className="mt-1 text-sm">
          {formatRange(loan.startDate, loan.endDate)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {details}
        </div>
        {loan.activity.length > 0 && (
          <ul
            aria-label="Automation activity"
            className="mt-3 space-y-1 text-sm text-muted"
          >
            {loan.activity.map((activity) => (
              <li key={activity._id} className="flex items-start gap-2">
                <Bell size={14} aria-hidden className="mt-[3px] shrink-0" />
                {describeActivity(activity, viewer, now)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}
