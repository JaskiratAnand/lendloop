"use client";

import { daysBetween, toIsoDate } from "@convex/lib/dates";
import {
  isHeldUp,
  isOverdue,
  isWithBorrower,
  type Party,
} from "@convex/lib/loanRules";
import { ViewTransition } from "react";
import {
  formatDay,
  formatDays,
  formatFirstName,
  formatRange,
} from "@/lib/format";
import type { MyLoan } from "@/lib/use-live";
import { useNow } from "@/lib/use-now";
import { EmailLog } from "../email-log";
import { LoanBadge } from "../loan-badge";
import { ToolPicture } from "../tool-picture";
import { TrustedBadge } from "../trusted-badge";
import { Row, RowFacts, RowList } from "../ui/row";
import { LoanActions } from "./loan-actions";

function describe(loan: MyLoan, party: Party, today: string): string {
  const range = formatRange(loan.startDate, loan.endDate);
  const { name } = loan.otherParty;

  if (loan.status === "requested") {
    const length = formatDays(daysBetween(loan.startDate, loan.endDate) + 1);
    return party === "lender" || loan.endDate < today
      ? `${range} (${length})`
      : `${range}. ${formatFirstName(name)} has not answered yet.`;
  }
  const who = party === "lender" ? name : `From ${name}`;
  if (isOverdue(loan, today))
    return `${who}, due back ${formatDay(loan.endDate)}`;
  if (isHeldUp(loan, today)) {
    return loan.pickup === "blocked"
      ? `${who}, ${range}. It is still out with someone else.`
      : `${who}, ${range}. It came back too late.`;
  }
  return isWithBorrower(loan, today)
    ? `${who}, until ${formatDay(loan.endDate)}`
    : `${who}, ${range}`;
}

/** One request or loan of the signed-in person, and what they can do about it. */
function LoanRow({
  loan,
  party,
  others,
  headingLevel,
  hasLog,
  now,
}: {
  loan: MyLoan;
  party: Party;
  others: MyLoan[];
  headingLevel: "h3" | "h4";
  hasLog: boolean;
  now: number;
}) {
  const today = toIsoDate(now);
  const { name, isTrustedLender, email } = loan.otherParty;

  return (
    <Row
      headingLevel={headingLevel}
      picture={
        <ToolPicture
          tool={{ name: loan.toolName, category: loan.category }}
          look="bench"
        />
      }
      title={
        party === "lender" && loan.status === "requested" ? (
          <>
            {name} <span className="font-normal">would like your</span>{" "}
            {loan.toolName}
          </>
        ) : (
          loan.toolName
        )
      }
      status={<LoanBadge loan={loan} today={today} onlyIfUnusual />}
      footer={
        <LoanActions
          isInRow
          loan={loan}
          party={party}
          others={others}
          today={today}
        />
      }
    >
      <p className="text-muted">{describe(loan, party, today)}</p>
      {(isTrustedLender || email) && (
        <RowFacts>
          {isTrustedLender && <TrustedBadge />}
          {email && (
            <span className="min-w-0">
              <a href={`mailto:${email}`} className="link break-all">
                {email}
              </a>
            </span>
          )}
        </RowFacts>
      )}
      {hasLog && <EmailLog emails={loan.activity} viewer={party} now={now} />}
    </Row>
  );
}

/** Rows glide when they are answered, also from one list to another. */
export function LoanList({
  loans,
  party,
  headingLevel = "h4",
  hasLog = false,
}: {
  loans: MyLoan[];
  party: Party;
  headingLevel?: "h3" | "h4";
  /** Whether each loan shows which emails were sent about it. */
  hasLog?: boolean;
}) {
  const now = useNow();
  return (
    <RowList>
      {loans.map((loan) => (
        <ViewTransition key={loan._id} name={`loan-${loan._id}`} share="auto">
          <LoanRow
            loan={loan}
            party={party}
            headingLevel={headingLevel}
            hasLog={hasLog}
            now={now}
            others={loans}
          />
        </ViewTransition>
      ))}
    </RowList>
  );
}
