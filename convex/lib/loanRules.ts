/**
 * The lending rules, as pure functions.
 *
 * Convex mutations use them to enforce, and the UI uses the same functions to
 * decide which buttons to show. The UI is a convenience; the mutation decides.
 */
import { addDays, isIsoDate } from "./dates";

export const MAX_LOAN_DAYS = 30;
export const MAX_DAYS_AHEAD = 180;

export const LOAN_STATUSES = [
  "requested",
  "approved",
  "declined",
  "cancelled",
  "returned",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];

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
      return (isApproved && !hasStarted) || (party === "borrower" && isPending);
    case "markReturned":
      // Lender only: a borrower could otherwise silence their own reminders.
      return party === "lender" && isApproved && hasStarted;
  }
}

/** Still going somewhere: waiting for an answer, or agreed and not finished. */
export function isOpen(loan: { status: LoanStatus }): boolean {
  return loan.status === "requested" || loan.status === "approved";
}

export function isOverdue(loan: LoanState, today: string): boolean {
  return loan.status === "approved" && loan.endDate < today;
}

/** The last day a loan can start on. It may end after that. */
export function getLastStartDate(today: string): string {
  return addDays(today, MAX_DAYS_AHEAD);
}

/** The last day of a loan of full length that starts on this day. */
export function getLastEndDate(startDate: string): string {
  return addDays(startDate, MAX_LOAN_DAYS - 1);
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
  if (endDate > getLastEndDate(startDate)) {
    return `Loans can last up to ${MAX_LOAN_DAYS} days.`;
  }
  if (startDate > getLastStartDate(today)) {
    return `Loans can start up to ${MAX_DAYS_AHEAD} days ahead.`;
  }
  return null;
}

/** An overdue tool is still out today, whatever its end date says. */
export function occupiedUntil(
  approvedLoan: { endDate: string },
  today: string,
): string {
  return approvedLoan.endDate < today ? today : approvedLoan.endDate;
}

/** Whether an approved loan blocks the requested dates. */
export function blocksDates(
  approvedLoan: DateRange,
  requested: DateRange,
  today: string,
): boolean {
  return (
    requested.startDate <= occupiedUntil(approvedLoan, today) &&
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
