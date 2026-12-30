"use client";

import { daysBetween } from "@convex/lib/dates";
import { isHeldUp, isOverdue, type Party } from "@convex/lib/loanRules";
import { useEffect, useRef } from "react";
import {
  formatDay,
  formatDays,
  formatFirstName,
  formatRange,
} from "@/lib/format";
import type { MyLoan } from "@/lib/use-live";
import { LoanActions } from "./loan-actions";

function describe(loan: MyLoan, party: Party, today: string) {
  const name = formatFirstName(loan.otherParty.name);
  const range = formatRange(loan.startDate, loan.endDate);
  const end = formatDay(loan.endDate);
  const isLender = party === "lender";

  if (loan.status === "requested") {
    const length = formatDays(daysBetween(loan.startDate, loan.endDate) + 1);
    return isLender
      ? { title: `${name} would like it`, text: `${range} (${length})` }
      : {
          title: `${name} has your request`,
          text: `${range}. You get an email as soon as ${name} answers.`,
        };
  }
  if (loan.startDate > today) {
    return isLender
      ? {
          title: `Booked for ${name}`,
          text: `${range}. Write to agree on the hand-over.`,
        }
      : {
          title: `Yours for ${range}`,
          text: `${name} said yes. Write to agree on the hand-over.`,
        };
  }
  if (isHeldUp(loan, today)) {
    const isStillOut = loan.pickup === "blocked";
    if (isLender) {
      return {
        title: isStillOut
          ? `${name} is waiting for it`
          : `${name} could not get it`,
        text: isStillOut
          ? `Booked for ${range}, but it is not back from the loan before.`
          : `Booked for ${range}, but it came back too late. Close the loan if they never got it.`,
      };
    }
    return {
      title: isStillOut ? "This is not back yet" : "This came back too late",
      text: isStillOut
        ? `You booked ${range}, but someone else still has it. Write to ask ${name} what is possible.`
        : `You booked ${range}. There is nothing to bring back, and ${name} can close the loan.`,
    };
  }
  const isLate = isOverdue(loan, today);
  if (isLender) {
    return {
      title: isLate
        ? `${name} was due to bring it back ${end}`
        : `${name} has it until ${end}`,
      text: `Mark it as returned as soon as you have it back.`,
    };
  }
  return {
    title: isLate ? `This was due back ${end}` : `You have this until ${end}`,
    text: `${name} marks it as returned when it is back.`,
  };
}

/** Where things stand between two neighbors, next to the tool it is about. */
export function LoanNote({
  loan,
  party,
  others,
  today,
  takesFocus = false,
}: {
  loan: MyLoan;
  party: Party;
  /** Every open loan of this tool that the signed-in person knows of. */
  others: MyLoan[];
  today: string;
  /** Takes over from the form that was just sent. */
  takesFocus?: boolean;
}) {
  const note = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (takesFocus) note.current?.focus();
  }, [takesFocus]);

  const { title, text } = describe(loan, party, today);
  const { email } = loan.otherParty;
  return (
    <div
      ref={note}
      tabIndex={-1}
      className="animate-settle rounded-lg bg-panel p-4 text-sm outline-none"
    >
      <p className="text-base font-bold">{title}</p>
      <p className="mt-1">{text}</p>
      {email && (
        <a href={`mailto:${email}`} className="link mt-1 block break-all">
          {email}
        </a>
      )}
      <LoanActions loan={loan} party={party} others={others} today={today} />
    </div>
  );
}
