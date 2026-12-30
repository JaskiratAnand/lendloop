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

/**
 * Whether an earlier loan was in the way of this one. It says nothing about a
 * loan that has not started yet, because the tool can still come back in time.
 *
 * - `clear`: no other loan was in the way.
 * - `blocked`: an earlier loan is still open.
 * - `delayed`: the tool came back late, but with days left to use it.
 * - `missed`: the tool came back after the last day.
 */
export type Pickup = "clear" | "blocked" | "delayed" | "missed";

type LoanState = DateRange & { status: LoanStatus; pickup: Pickup };

/** An approved loan, as it is stored. */
type Booking = DateRange & {
  /** The day an earlier loan ended that was still open when this one began. */
  toolBackOn?: string;
};

/** The borrower never got the tool, so this loan does not reserve it. */
export function isMissed({ endDate, toolBackOn }: Booking): boolean {
  return toolBackOn !== undefined && toolBackOn > endDate;
}

/** Whether one of these approved loans of the same tool has to end first. */
export function isBlocked(booking: Booking, others: Booking[]): boolean {
  return others.some(
    (other) => other.startDate < booking.startDate && !isMissed(other),
  );
}

export function getPickup(booking: Booking, others: Booking[]): Pickup {
  if (isBlocked(booking, others)) return "blocked";
  if (isMissed(booking)) return "missed";
  return booking.toolBackOn ? "delayed" : "clear";
}

export function canPerform(
  action: LoanAction,
  party: Party,
  loan: LoanState,
  today: string,
): boolean {
  const isPending = loan.status === "requested";
  const isUpcoming = loan.status === "approved" && loan.startDate > today;

  switch (action) {
    case "approve":
      return party === "lender" && isPending && loan.endDate >= today;
    case "decline":
      return party === "lender" && isPending;
    case "cancel":
      if (isPending) return party === "borrower";
      // Once the tool may have changed hands, the way out is "returned". If an
      // earlier loan was in the way, the lender can also say that it never did.
      // Not the borrower, who could otherwise silence their own reminders.
      return (
        isUpcoming ||
        (party === "lender" &&
          hasStarted(loan, today) &&
          loan.pickup !== "clear")
      );
    case "markReturned":
      // Lender only, for the same reason. While the tool is still out on an
      // earlier loan, it cannot come back from this one.
      return (
        party === "lender" &&
        hasStarted(loan, today) &&
        loan.pickup !== "blocked"
      );
  }
}

/** Still going somewhere: waiting for an answer, or agreed and not finished. */
export function isOpen(loan: { status: LoanStatus }): boolean {
  return loan.status === "requested" || loan.status === "approved";
}

function hasStarted(loan: LoanState, today: string): boolean {
  return loan.status === "approved" && loan.startDate <= today;
}

/** It should have begun, but the borrower could not get the tool. */
export function isHeldUp(loan: LoanState, today: string): boolean {
  return (
    hasStarted(loan, today) &&
    (loan.pickup === "blocked" || loan.pickup === "missed")
  );
}

/** The borrower has the tool, as far as the app knows. */
export function isWithBorrower(loan: LoanState, today: string): boolean {
  return hasStarted(loan, today) && !isHeldUp(loan, today);
}

/** Nobody is late with a tool that they could not get. */
export function isOverdue(loan: LoanState, today: string): boolean {
  return isWithBorrower(loan, today) && loan.endDate < today;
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

/** Pass only the loans that reserve the tool. */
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
