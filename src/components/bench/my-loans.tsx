"use client";

import type { Party } from "@convex/lib/loanRules";
import { type MyLoan, useLoans } from "@/lib/use-live";
import { ListSkeleton } from "../ui/feedback";
import { LoanList } from "./loan-row";
import { Section } from "./section";

/** What needs doing comes first: answers for lenders, returns for borrowers. */
function groupLoans(loans: MyLoan[], party: Party) {
  const byStart = (a: MyLoan, b: MyLoan) =>
    a.startDate.localeCompare(b.startDate);
  const waiting = {
    title:
      party === "lender" ? "Waiting for your answer" : "Waiting for an answer",
    loans: loans.filter((loan) => loan.status === "requested").sort(byStart),
  };
  const current = {
    title: "Current and upcoming",
    loans: loans.filter((loan) => loan.status === "approved").sort(byStart),
  };
  const past = {
    title: "Past",
    loans: loans
      .filter((loan) => !["requested", "approved"].includes(loan.status))
      .sort((a, b) => b._creationTime - a._creationTime),
  };
  return (
    party === "lender" ? [waiting, current, past] : [current, waiting, past]
  ).filter((group) => group.loans.length > 0);
}

/** Everything on one side of the deal, with the emails sent about it. */
export function MyLoans({
  party,
  empty,
}: {
  party: Party;
  empty: React.ReactNode;
}) {
  const loans = useLoans(party);
  if (loans === undefined) return <ListSkeleton />;
  if (loans.length === 0) return empty;
  return (
    <div className="space-y-9">
      {groupLoans(loans, party).map((group) => (
        <Section
          key={group.title}
          title={group.title}
          count={group.loans.length}
        >
          <LoanList loans={group.loans} party={party} hasLog />
        </Section>
      ))}
    </div>
  );
}
