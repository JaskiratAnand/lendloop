"use client";

import { isOpen, isWithBorrower } from "@convex/lib/loanRules";
import { memo } from "react";
import { formatDay } from "@/lib/format";
import { showOnBench } from "@/lib/use-board-url";
import type { ListedTool, MyLoan } from "@/lib/use-live";
import { ToolPicture } from "../tool-picture";
import { FILL, Place } from "./place";

/** What to know about a tool at a glance. */
function describe(
  { availability, isMine, ownerName }: ListedTool,
  myLoans: MyLoan[],
  today: string,
): React.ReactNode {
  if (availability.status === "on_loan") {
    const isLate = availability.dueBack < today;
    if (myLoans.some((loan) => isWithBorrower(loan, today))) {
      return isLate ? "You have it, late" : "You have it";
    }
    return isLate ? "Late" : `Back ${formatDay(availability.dueBack)}`;
  }
  const booked = myLoans.find(
    (loan) => loan.status === "approved" && loan.startDate > today,
  );
  if (booked) return `Yours from ${formatDay(booked.startDate)}`;
  if (myLoans.some((loan) => loan.status === "requested")) return "You asked";
  if (isMine) return "Your tool";
  return (
    <>
      <span className="sr-only">Available from </span>
      {ownerName}
    </>
  );
}

/**
 * One tool on the wall. While it is out or picked, only its shape is left.
 * Memoized, so that a transition only touches the tools it is about.
 */
export const Peg = memo(function Peg({
  tool,
  loans,
  isPicked,
  today,
}: {
  tool: ListedTool;
  /** Everything I asked to borrow. */
  loans: MyLoan[] | undefined;
  isPicked: boolean;
  today: string;
}) {
  const isOut = tool.availability.status === "on_loan";
  const myLoans =
    loans?.filter((loan) => loan.toolId === tool._id && isOpen(loan)) ?? [];
  return (
    <Place
      tool={tool}
      note={describe(tool, myLoans, today)}
      isOut={isOut}
      id={`peg-${tool._id}`}
      aria-pressed={isPicked}
      onClick={() => showOnBench({ tool: isPicked ? null : tool._id })}
    >
      {!isOut && !isPicked && (
        <ToolPicture
          swings
          tool={tool}
          look="wall"
          glideName={`tool-${tool._id}`}
          className={FILL}
        />
      )}
    </Place>
  );
});
