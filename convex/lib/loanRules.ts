/**
 * The lending rules, as pure functions.
 *
 * Convex mutations use them to enforce, and the UI uses the same functions to
 * decide which buttons to show. The UI is a convenience; the mutation decides.
 */
import { daysBetween, isIsoDate } from "./dates";

export const MAX_LOAN_DAYS = 30;
export const MAX_DAYS_AHEAD = 180;

export type LoanStatus =
  | "requested"
  | "approved"
  | "declined"
  | "cancelled"
  | "returned";

export type LoanAction = "approve" | "decline" | "cancel" | "markReturned";

export type Party = "lender" | "borrower";

type DateRange = { startDate: string; endDate: string };
type LoanState = DateRange & { status: LoanStatus };

export function canPerform(
  action: LoanAction,
  party: Party,
  loan: LoanState,
  today: string,
): boolean {
  const isPending = loan.status === "requested";
  const isApproved = loan.status === "approved";
  const hasStarted = loan.startDate <= today;

  switch (action) {
    case "approve":
      return party === "lender" && isPending && loan.endDate >= today;
    case "decline":
      return party === "lender" && isPending;
    case "cancel":
      // Once the tool may have changed hands, the way out is "returned".
      return (
        (isApproved && !hasStarted) || (party === "borrower" && isPending)
      );
    case "markReturned":
      // Lender only: a borrower could otherwise silence their own reminders.
      return party === "lender" && isApproved && hasStarted;
  }
}

export function isOverdue(loan: LoanState, today: string): boolean {
  return loan.status === "approved" && loan.endDate < today;
}

/** Returns a user-facing problem, or null when the dates are bookable. */
export function findDateProblem(
  { startDate, endDate }: DateRange,
  today: string,
): string | null {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    return "Pick a valid start and end date.";
  }
  if (startDate < today) return "The start date is in the past.";
  if (endDate < startDate) return "The end date is before the start date.";
  if (daysBetween(startDate, endDate) + 1 > MAX_LOAN_DAYS) {
    return `Loans can last up to ${MAX_LOAN_DAYS} days.`;
  }
  if (daysBetween(today, startDate) > MAX_DAYS_AHEAD) {
    return `You can book up to ${MAX_DAYS_AHEAD} days ahead.`;
  }
  return null;
}

/**
 * Whether an approved loan blocks the requested dates. A tool that is overdue is
 * still out today, whatever its end date says.
 */
export function blocksDates(
  approvedLoan: DateRange,
  requested: DateRange,
  today: string,
): boolean {
  const occupiedUntil =
    approvedLoan.endDate < today ? today : approvedLoan.endDate;
  return (
    requested.startDate <= occupiedUntil &&
    approvedLoan.startDate <= requested.endDate
  );
}

export type Availability =
  | { status: "available"; reservedFrom: string | null }
  | { status: "on_loan"; dueBack: string };

/** Pass only approved loans: those are the ones that reserve a tool. */
export function getAvailability(
  approvedLoans: DateRange[],
  today: string,
): Availability {
  const byStart = [...approvedLoans].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  const next = byStart[0];
  if (!next) return { status: "available", reservedFrom: null };
  return next.startDate <= today
    ? { status: "on_loan", dueBack: next.endDate }
    : { status: "available", reservedFrom: next.startDate };
}
