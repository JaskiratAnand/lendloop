"use client";

import { api } from "@convex/_generated/api";
import {
  canPerform,
  type LoanAction,
  type Party,
} from "@convex/lib/loanRules";
import { toIsoDate } from "@convex/lib/dates";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useNow } from "@/lib/use-now";
import { useSubmit } from "@/lib/use-submit";
import { LoanRow } from "./loan-row";
import { TrustedBadge } from "./trusted-badge";
import { Button } from "./ui/button";
import { ConfirmButton } from "./ui/confirm-button";
import { ErrorMessage, ListSkeleton } from "./ui/feedback";

type MyLoan = FunctionReturnType<typeof api.loans.listMine>[number];

/** The signed-in person's loans, seen from one side of the deal. */
export function MyLoans({
  loans,
  party,
  empty,
}: {
  loans: MyLoan[] | undefined;
  party: Party;
  empty: React.ReactNode;
}) {
  const now = useNow();
  const today = toIsoDate(now);

  if (loans === undefined) return <ListSkeleton />;
  if (loans.length === 0) return empty;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {loans.map((loan) => (
        <LoanRow
          key={loan._id}
          loan={loan}
          viewer={party}
          today={today}
          now={now}
          details={
            <>
              <span>
                {party === "lender" ? "Requested by" : "Lent by"}{" "}
                {loan.otherParty.name}
              </span>
              {loan.otherParty.isTrustedLender && <TrustedBadge />}
              {loan.otherParty.email && (
                <a
                  href={`mailto:${loan.otherParty.email}`}
                  className="text-ink underline underline-offset-2"
                >
                  {loan.otherParty.email}
                </a>
              )}
            </>
          }
        >
          <LoanActions loan={loan} party={party} today={today} />
        </LoanRow>
      ))}
    </ul>
  );
}

function LoanActions({
  loan,
  party,
  today,
}: {
  loan: MyLoan;
  party: Party;
  today: string;
}) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);
  const { submit, isPending, error } = useSubmit();

  const can = (action: LoanAction) => canPerform(action, party, loan, today);
  const args = { loanId: loan._id };

  return (
    <>
      {can("approve") && (
        <Button
          variant="primary"
          disabled={isPending}
          onClick={() => submit(() => approve(args))}
        >
          Approve
        </Button>
      )}
      {can("decline") && (
        <Button
          disabled={isPending}
          onClick={() => submit(() => decline(args))}
        >
          Decline
        </Button>
      )}
      {can("markReturned") && (
        <Button
          variant="primary"
          disabled={isPending}
          onClick={() => submit(() => markReturned(args))}
        >
          Mark as returned
        </Button>
      )}
      {can("cancel") && (
        <ConfirmButton
          label={loan.status === "approved" ? "Cancel loan" : "Cancel request"}
          confirmLabel="Yes, cancel"
          disabled={isPending}
          onConfirm={() => submit(() => cancel(args))}
        />
      )}
      <ErrorMessage message={error} />
    </>
  );
}
