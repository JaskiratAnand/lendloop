"use client";

import { isOverdue } from "@convex/lib/loanRules";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { ViewTransition } from "react";
import { showOnBench, useBoardUrl } from "@/lib/use-board-url";
import { useLoans } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import { BoardLink } from "../board-link";

export const BENCH_TITLE_ID = "bench-title";
export const BENCH_HANDLE_ID = "bench-handle";

/**
 * The white side of the board. On small screens it is a panel over the wall,
 * and its handle stays at the bottom while it is closed.
 */
export function Bench({ children }: { children: React.ReactNode }) {
  const { view, isBenchOpen } = useBoardUrl();
  return (
    // Moves the panel itself on small screens, and swaps what lies on it.
    <ViewTransition default="bench">
      <aside
        id="bench"
        aria-label="Your bench"
        data-open={isBenchOpen}
        className="group/bench surface fixed inset-x-0 top-16 bottom-0 z-30 flex flex-col rounded-t-2xl shadow-[0_-12px_40px_rgb(0_0_0/0.3)] not-data-[open=true]:translate-y-[calc(100%-4rem-env(safe-area-inset-bottom))] lg:sticky lg:top-0 lg:h-dvh lg:w-[25rem] lg:shrink-0 lg:translate-y-0! lg:rounded-none lg:shadow-none"
      >
        <Handle />
        {/* Keeps the rows of a view together while it comes or goes. */}
        <ViewTransition key={view} default="none">
          {/* Relative, or the hidden labels inside make the page itself longer. */}
          <div className="relative min-h-0 flex-1 animate-settle overflow-y-auto overscroll-contain px-6 pt-2 pb-[max(2.5rem,env(safe-area-inset-bottom))] max-lg:group-not-data-[open=true]/bench:invisible lg:pt-6">
            {children}
          </div>
        </ViewTransition>
      </aside>
    </ViewTransition>
  );
}

function Handle() {
  const { isWall, isBenchOpen } = useBoardUrl();
  const waitingCount = useWaitingCount();
  const className =
    "flex h-16 w-full shrink-0 items-center gap-2 rounded-t-2xl px-6 text-left font-bold lg:hidden";

  // Another view is a page of its own, so leaving it takes a link.
  if (!isWall) {
    return (
      <nav aria-label="Bench" className={className}>
        <BoardLink
          id={BENCH_HANDLE_ID}
          path="/tools"
          className="flex h-full items-center gap-2"
        >
          <ChevronDown size={20} aria-hidden /> Back to the wall
        </BoardLink>
        <BoardLink
          path="/tools"
          bench="open"
          className="ml-auto flex h-full items-center text-sm text-muted"
        >
          Your bench
        </BoardLink>
      </nav>
    );
  }
  return (
    <button
      id={BENCH_HANDLE_ID}
      type="button"
      aria-expanded={isBenchOpen}
      aria-controls="bench"
      onClick={() =>
        showOnBench(
          isBenchOpen ? { tool: null, bench: null } : { bench: "open" },
        )
      }
      className={className}
    >
      {isBenchOpen ? (
        <>
          <ChevronDown size={20} aria-hidden /> Back to the wall
        </>
      ) : (
        <>
          <span className="text-lg font-extrabold">Your bench</span>{" "}
          <span className="ml-auto text-sm font-medium text-muted">
            {waitingCount > 0 && `${waitingCount} waiting for you`}
          </span>
          <ChevronUp size={20} aria-hidden />
        </>
      )}
    </button>
  );
}

/** What only this person can move forward: answers to give, tools to return. */
function useWaitingCount(): number {
  const today = useToday();
  const incoming = useLoans("lender") ?? [];
  const borrowed = useLoans("borrower") ?? [];
  return (
    incoming.filter((loan) => loan.status === "requested").length +
    borrowed.filter((loan) => isOverdue(loan, today)).length
  );
}

/** One view on the bench: a title and what belongs to it. */
export function BenchView({
  title,
  back,
  action,
  children,
}: {
  title: string;
  /** Replaces the way back to the overview. `null` leaves it out. */
  back?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      {back === undefined ? (
        <BoardLink path="/tools" className={BACK_CLASS}>
          <ArrowLeft size={16} aria-hidden /> Your bench
        </BoardLink>
      ) : (
        back
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2
          id={BENCH_TITLE_ID}
          tabIndex={-1}
          className="max-w-full min-w-0 text-2xl font-extrabold font-stretch-[110%] break-words outline-none"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </>
  );
}

/** On small screens the handle leads back, so these are left out there. */
export const BACK_CLASS =
  "mb-3 -ml-1 flex h-10 w-fit cursor-pointer items-center gap-2 rounded-md px-1 text-sm font-bold text-muted transition-colors duration-150 hover:text-ink max-lg:hidden";
