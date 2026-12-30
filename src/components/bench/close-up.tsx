"use client";

import { CATEGORIES, CONDITIONS } from "@convex/lib/catalog";
import {
  type Availability,
  isOpen,
  isOverdue,
  type Party,
} from "@convex/lib/loanRules";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { formatDay } from "@/lib/format";
import { showOnBench, useBoardUrl } from "@/lib/use-board-url";
import { type ListedTool, type MyLoan, useLoans } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import { ToolFormDialog } from "../tool-form-dialog";
import { ToolPicture } from "../tool-picture";
import { TrustedBadge } from "../trusted-badge";
import { BareButton } from "../ui/button";
import { ListSkeleton } from "../ui/feedback";
import { RowFacts } from "../ui/row";
import { BACK_CLASS, BenchView } from "./bench";
import { DeleteListing } from "./delete-listing";
import { LoanNote } from "./loan-note";
import { RequestForm } from "./request-form";

/** The tool that was picked from the wall, and everything to do with it. */
export function CloseUp({
  tool,
}: {
  /** `null` if there is no such tool, `undefined` while it loads. */
  tool: ListedTool | null | undefined;
}) {
  const today = useToday();
  const { isWall } = useBoardUrl();
  const party = tool?.isMine ? "lender" : "borrower";
  const loans = useLoans(party);

  const back = (
    <BareButton
      onClick={() => showOnBench({ tool: null, bench: null })}
      className={BACK_CLASS}
    >
      <ArrowLeft size={16} aria-hidden />
      {isWall ? "Back to your bench" : "Back"}
    </BareButton>
  );
  if (tool === undefined || !loans) {
    return (
      <BenchView title="A closer look" back={back}>
        <ListSkeleton />
      </BenchView>
    );
  }
  if (tool === null) {
    return (
      <BenchView title="This tool is gone" back={back}>
        <p className="text-muted">
          Its owner took it off the wall, or the link is wrong.
        </p>
      </BenchView>
    );
  }
  return (
    <Details
      tool={tool}
      today={today}
      back={back}
      party={party}
      loans={loans.filter((loan) => loan.toolId === tool._id && isOpen(loan))}
    />
  );
}

function Details({
  tool,
  party,
  loans,
  today,
  back,
}: {
  tool: ListedTool;
  party: Party;
  /** What is open between the signed-in person and others about this tool. */
  loans: MyLoan[];
  today: string;
  back: React.ReactNode;
}) {
  const [hasJustAsked, setHasJustAsked] = useState(false);
  const isWithMe =
    !tool.isMine &&
    loans.some((loan) => loan.status === "approved" && loan.startDate <= today);
  const isHere = tool.availability.status === "available" || isWithMe;
  // One open request per tool is the limit, and a late tool goes back first.
  const canAsk = !loans.some(
    (loan) => loan.status === "requested" || isOverdue(loan, today),
  );

  return (
    <BenchView
      title={tool.name}
      back={back}
      picture={
        <div className="pegboard mb-5 h-44 rounded-xl p-6">
          <ToolPicture
            tool={tool}
            look={isHere ? "wall" : "shape"}
            glideName={`tool-${tool._id}`}
            className="size-full"
          />
        </div>
      }
    >
      <div className="-mt-4 space-y-3">
        <RowFacts>
          <span>{tool.isMine ? "Your tool" : `From ${tool.ownerName}`}</span>
          {tool.ownerIsTrusted && <TrustedBadge />}
        </RowFacts>
        <p className="max-w-prose text-pretty break-words">
          {tool.description}
        </p>
        <div className="text-sm">
          <RowFacts>
            <span>{CATEGORIES[tool.category]}</span>
            <span>Condition: {CONDITIONS[tool.condition].toLowerCase()}</span>
          </RowFacts>
          {!isWithMe && (
            <Whereabouts availability={tool.availability} today={today} />
          )}
        </div>
      </div>
      <div className="mt-6 space-y-6 border-t border-line pt-5">
        {loans.map((loan) => (
          <LoanNote
            key={loan._id}
            loan={loan}
            party={party}
            others={loans}
            today={today}
            takesFocus={hasJustAsked && loan.status === "requested"}
          />
        ))}
        {tool.isMine ? (
          <div className="flex gap-2">
            <ToolFormDialog
              tool={tool}
              triggerVariant="primary"
              trigger={
                <span>
                  Edit <span className="sr-only">{tool.name}</span>
                </span>
              }
            />
            <DeleteListing
              tool={tool}
              onDeleted={() => showOnBench({ tool: null })}
            />
          </div>
        ) : (
          canAsk && (
            <RequestForm
              tool={tool}
              today={today}
              onSent={() => setHasJustAsked(true)}
            />
          )
        )}
      </div>
    </BenchView>
  );
}

function Whereabouts({
  availability,
  today,
}: {
  availability: Availability;
  today: string;
}) {
  let text = "On the wall, ready to borrow";
  if (availability.status === "on_loan") {
    text =
      availability.dueBack < today
        ? `Out, and late. It was due back ${formatDay(availability.dueBack)}`
        : `Out until ${formatDay(availability.dueBack)}`;
  } else if (availability.reservedFrom) {
    text = `On the wall, booked from ${formatDay(availability.reservedFrom)}`;
  }
  return <p className="mt-1 font-bold">{text}</p>;
}
