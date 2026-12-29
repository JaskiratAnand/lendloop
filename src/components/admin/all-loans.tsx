"use client";

import { api } from "@convex/_generated/api";
import { toIsoDate } from "@convex/lib/dates";
import { useQuery } from "convex/react";
import { useNow } from "@/lib/use-now";
import { LoanRow } from "../loan-row";
import { EmptyState, ListSkeleton } from "../ui/feedback";

export function AllLoans() {
  const now = useNow();
  const loans = useQuery(api.loans.listAll);

  if (loans === undefined) return <ListSkeleton />;
  if (loans.length === 0) {
    return (
      <EmptyState title="No loans yet">
        Every request between members shows up here.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {loans.map((loan) => (
        <LoanRow
          key={loan._id}
          loan={loan}
          now={now}
          today={toIsoDate(now)}
          details={
            <span>
              From {loan.lenderName} to {loan.borrowerName}
            </span>
          }
        />
      ))}
    </ul>
  );
}
