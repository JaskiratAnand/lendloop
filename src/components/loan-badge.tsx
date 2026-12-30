import { daysBetween } from "@convex/lib/dates";
import {
  isHeldUp,
  isOverdue,
  isWithBorrower,
  type LoanStatus,
  type Pickup,
} from "@convex/lib/loanRules";
import { formatDays } from "@/lib/format";
import { Badge, type Tone } from "./ui/badge";

type Loan = {
  startDate: string;
  endDate: string;
  status: LoanStatus;
  pickup: Pickup;
};

const STATUS: Record<LoanStatus, { label: string; tone: Tone }> = {
  requested: { label: "Waiting for answer", tone: "attention" },
  approved: { label: "Approved", tone: "ok" },
  declined: { label: "Declined", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  returned: { label: "Returned", tone: "neutral" },
};

function describe(loan: Loan, today: string): { label: string; tone: Tone } {
  if (isOverdue(loan, today)) {
    const late = formatDays(daysBetween(loan.endDate, today));
    return { label: `Overdue by ${late}`, tone: "danger" };
  }
  if (isHeldUp(loan, today)) {
    return { label: "Not handed over", tone: "neutral" };
  }
  if (isWithBorrower(loan, today)) {
    return { label: "On loan", tone: "ok" };
  }
  if (loan.status === "requested" && loan.endDate < today) {
    return { label: "Dates have passed", tone: "neutral" };
  }
  return STATUS[loan.status];
}

export function LoanBadge({
  loan,
  today,
  onlyIfUnusual = false,
}: {
  loan: Loan;
  today: string;
  /** Leaves out what the reader already knows from the heading above. */
  onlyIfUnusual?: boolean;
}) {
  const { label, tone } = describe(loan, today);
  if (onlyIfUnusual && (tone === "ok" || tone === "attention")) return null;
  return <Badge tone={tone}>{label}</Badge>;
}
