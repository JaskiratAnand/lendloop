"use client";

import { api } from "@convex/_generated/api";
import {
  blocksDates,
  canPerform,
  type LoanAction,
  type Party,
} from "@convex/lib/loanRules";
import { toast } from "@ui-sdk/react/toast";
import { useMutation } from "convex/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatFirstName, formatNames } from "@/lib/format";
import type { MyLoan } from "@/lib/use-live";
import { useSubmit } from "@/lib/use-submit";
import { Button } from "../ui/button";
import { ErrorMessage } from "../ui/feedback";
import { Reveal } from "../ui/reveal";
import { BENCH_TITLE_ID } from "./bench";

type Step = {
  action: LoanAction;
  label: string;
  isMain?: boolean;
  question: string;
  /** What happens to whom. */
  consequence: string;
  confirmLabel: string;
  run: () => Promise<unknown>;
  done: string;
};

/** What this person can do about a loan. Every step says first what it does. */
export function LoanActions({
  loan,
  party,
  others,
  today,
  isInRow = false,
}: {
  loan: MyLoan;
  party: Party;
  /** The loans around it, to name the requests that an approval declines. */
  others: MyLoan[];
  today: string;
  /** Lines up with the text of a row, which has a picture before it. */
  isInRow?: boolean;
}) {
  const rivals = others.filter(
    (other) =>
      other._id !== loan._id &&
      other.status === "requested" &&
      other.toolId === loan.toolId &&
      blocksDates(loan, other, today),
  );
  const steps = useSteps(loan, rivals, today).filter(({ action }) =>
    canPerform(action, party, loan, today),
  );
  const [asked, setAsked] = useState<LoanAction | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const { submit, error, setError } = useSubmit();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement>(null);

  if (steps.length === 0) return null;
  // Stays on the last one while it closes, so its text does not vanish early.
  const step = steps.find(({ action }) => action === asked);

  function ask(action: LoanAction, button: HTMLElement) {
    opener.current = button;
    flushSync(() => {
      setAsked(action);
      setIsAsking(true);
      setError(null);
    });
    panel.current?.focus({ preventScroll: true });
  }

  function goBack() {
    flushSync(() => setIsAsking(false));
    opener.current?.focus({ preventScroll: true });
  }

  async function confirm({ run, done }: Step) {
    if (!(await submit(run))) return;
    setIsAsking(false);
    toast.success(done);
    // The buttons go away with the step they were for.
    document.getElementById(BENCH_TITLE_ID)?.focus({ preventScroll: true });
  }

  return (
    <>
      <Reveal isOpen={!isAsking}>
        <div
          className={`flex flex-wrap gap-1 pt-2 ${isInRow ? "pl-[4.5rem]" : ""}`}
        >
          {steps.map(({ action, label, isMain }) => (
            <Button
              key={action}
              // On its own, a quiet button looks like text, so it lines up.
              isFlush={!steps[0].isMain}
              variant={isMain ? "primary" : "quiet"}
              onClick={(event) => ask(action, event.currentTarget)}
            >
              <span>
                {label}{" "}
                <span className="sr-only">
                  {loan.toolName}, {loan.otherParty.name}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </Reveal>
      <Reveal isOpen={isAsking}>
        {step && (
          <div
            ref={panel}
            role="group"
            aria-label={step.question}
            tabIndex={-1}
            className={`mt-3 space-y-3 text-sm outline-none ${isInRow ? "rounded-lg bg-panel p-4" : ""}`}
          >
            <p>
              <strong className="block">{step.question}</strong>
              {step.consequence}
            </p>
            <ErrorMessage message={error} />
            <div className="flex flex-wrap gap-1">
              <Button
                variant={step.isMain ? "primary" : "danger"}
                data-agent-confirm={step.consequence}
                onClick={() => confirm(step)}
              >
                {step.confirmLabel}
              </Button>
              <Button variant="quiet" onClick={goBack}>
                Go back
              </Button>
            </div>
          </div>
        )}
      </Reveal>
    </>
  );
}

function useSteps(loan: MyLoan, rivals: MyLoan[], today: string): Step[] {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);

  const args = { loanId: loan._id };
  const { toolName } = loan;
  const name = formatFirstName(loan.otherParty.name);
  const rivalNames = formatNames(
    rivals.map(({ otherParty }) => formatFirstName(otherParty.name)),
  );
  const isAgreed = loan.status === "approved";
  const hasStarted = isAgreed && loan.startDate <= today;

  return [
    {
      action: "approve",
      label: "Lend it",
      isMain: true,
      question: `Lend it to ${name}?`,
      consequence: `You and ${name} see each other's email address until the tool is back.${
        rivals.length > 0
          ? ` ${rivalNames} asked for some of the same days and will be told no.`
          : ""
      }`,
      confirmLabel: "Yes, lend it",
      run: () => approve(args),
      done: `${name} can borrow ${toolName}, and gets an email now`,
    },
    {
      action: "decline",
      label: "Not this time",
      question: `Say no to ${name}?`,
      consequence: `${name} gets an email about it. You cannot undo this.`,
      confirmLabel: "Yes, say no",
      run: () => decline(args),
      done: `You said no to ${name}`,
    },
    {
      action: "markReturned",
      label: "It's back",
      isMain: true,
      question: `Is ${toolName} back with you?`,
      consequence: `This ends the loan. ${name} gets an email, and you no longer see each other's email address.`,
      confirmLabel: "Yes, it is back",
      run: () => markReturned(args),
      done: `${toolName} is marked as returned`,
    },
    // Two ways to cancel: before the first day, and after a loan before this one
    // kept the tool for too long.
    hasStarted
      ? {
          action: "cancel",
          label: "Never handed over",
          question: `Did ${name} never get ${toolName}?`,
          consequence: `This cancels the loan. ${name} gets an email, and you no longer see each other's email address.`,
          confirmLabel: "Yes, cancel it",
          run: () => cancel(args),
          done: `The loan of ${toolName} is cancelled`,
        }
      : {
          action: "cancel",
          label: isAgreed ? "Cancel loan" : "Take it back",
          question: isAgreed
            ? `Cancel the loan of ${toolName}?`
            : "Take your request back?",
          consequence: `${name} gets an email about it. To borrow it after all, a new request is needed.`,
          confirmLabel: isAgreed ? "Yes, cancel it" : "Yes, take it back",
          run: () => cancel(args),
          done: isAgreed
            ? `The loan of ${toolName} is cancelled`
            : `Your request for ${toolName} is taken back`,
        },
  ];
}
