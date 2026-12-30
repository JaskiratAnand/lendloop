"use client";

import { isOverdue } from "@convex/lib/loanRules";
import { ArrowLeft, ChevronDown, ChevronUp, X } from "lucide-react";
import { ViewTransition } from "react";
import { showOnBench, useBoardUrl } from "@/lib/use-board-url";
import { useLoans } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import { BoardLink } from "../board-link";
import { BareButton, Button } from "../ui/button";

export const BENCH_TITLE_ID = "bench-title";
export const BENCH_HANDLE_ID = "bench-handle";
export const BENCH_OPENER_ID = "bench-opener";

/**
 * The white side of the board. While it is closed, it lies next to the screen,
 * or below it on small screens, where it opens over the wall and only its
 * handle stays in sight.
 */
export function Bench({ children }: { children: React.ReactNode }) {
  const { view, bench } = useBoardUrl();
  return (
    // Moves the panel itself, and swaps what lies on it.
    <ViewTransition
      default={bench === "closed" ? "bench bench-leaves" : "bench"}
    >
      <aside
        id="bench"
        aria-label="Your bench"
        data-bench={bench}
        className="group/bench surface fixed inset-x-0 top-16 bottom-0 z-30 flex flex-col rounded-t-2xl shadow-[0_-12px_40px_rgb(0_0_0/0.3)] max-lg:not-data-[bench=open]:translate-y-[calc(100%-4rem-env(safe-area-inset-bottom))] lg:sticky lg:inset-x-auto lg:top-0 lg:h-dvh lg:w-[25rem] lg:shrink-0 lg:rounded-none lg:shadow-none lg:data-[bench=closed]:-mr-[25rem]"
      >
        <Handle />
        {/* Keeps the rows of a view together while it comes or goes. */}
        <ViewTransition key={view} default="none">
          {/* Relative, or the hidden labels inside make the page itself longer. */}
          <div className="relative min-h-0 flex-1 animate-settle overflow-y-auto overscroll-contain px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] max-lg:pt-2 max-lg:group-not-data-[bench=open]/bench:invisible lg:scroll-pt-18 lg:group-data-[bench=closed]/bench:invisible">
            {children}
          </div>
        </ViewTransition>
      </aside>
    </ViewTransition>
  );
}

function Handle() {
  const { isWall, bench } = useBoardUrl();
  const isOpen = bench === "open";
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
          <ChevronDown aria-hidden className="size-5" /> Back to the wall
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
    <BareButton
      id={BENCH_HANDLE_ID}
      aria-expanded={isOpen}
      aria-controls="bench"
      onClick={() =>
        showOnBench(isOpen ? { tool: null, bench: null } : { bench: "open" })
      }
      className={className}
    >
      {isOpen ? (
        <>
          <ChevronDown aria-hidden className="size-5" /> Back to the wall
        </>
      ) : (
        <>
          <span className="text-lg font-extrabold">Your bench</span>{" "}
          <span className="ml-auto text-sm font-medium text-muted">
            {waitingCount > 0 && `${waitingCount} waiting for you`}
          </span>
          <ChevronUp aria-hidden className="size-5" />
        </>
      )}
    </BareButton>
  );
}

/** Brings the bench back on large screens. Small ones have the handle. */
export function BenchOpener() {
  const waitingCount = useWaitingCount();
  return (
    <div className="max-lg:hidden">
      <Button
        id={BENCH_OPENER_ID}
        variant="board"
        aria-expanded={false}
        aria-controls="bench"
        onClick={() => showOnBench({ bench: null })}
      >
        Your bench{" "}
        {waitingCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-tool px-1.5 text-xs text-ink tabular-nums">
            {waitingCount} <span className="sr-only">waiting for you</span>
          </span>
        )}
      </Button>
    </div>
  );
}

function Closer() {
  const { isWall } = useBoardUrl();
  const look = {
    "aria-label": "Close your bench",
    className:
      "-mr-2.5 ml-auto grid size-10 shrink-0 cursor-pointer place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-panel hover:text-ink max-lg:hidden",
    children: <X aria-hidden className="size-5" />,
  };
  // As in the handle: another view is a page of its own.
  if (!isWall) return <BoardLink path="/tools" bench="closed" {...look} />;
  return (
    <BareButton
      onClick={() => showOnBench({ tool: null, bench: "closed" })}
      {...look}
    />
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
  picture,
  action,
  children,
}: {
  title: string;
  /** Replaces the way back to the overview. `null` leaves it out. */
  back?: React.ReactNode;
  picture?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { bench } = useBoardUrl();
  const heading = (
    <h2
      id={BENCH_TITLE_ID}
      tabIndex={-1}
      className="max-w-full min-w-0 text-2xl font-extrabold font-stretch-[110%] break-words outline-none"
    >
      {title}
    </h2>
  );
  const isStart = back === null;
  return (
    <>
      {/* Stays in sight on large screens, so a long view can be left anywhere. */}
      <div
        className={`flex items-center lg:sticky lg:top-0 lg:z-10 lg:-mx-6 lg:mb-2 lg:h-18 lg:bg-white lg:px-6 lg:pt-2 ${isStart ? "max-lg:mb-6" : ""}`}
      >
        {isStart ? heading : (back ?? <BackToBench />)}
        {bench !== "closed" && <Closer />}
      </div>
      {picture}
      {!isStart && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {heading}
          {action}
        </div>
      )}
      {children}
    </>
  );
}

function BackToBench() {
  return (
    <BoardLink path="/tools" className={BACK_CLASS}>
      <ArrowLeft size={16} aria-hidden /> Your bench
    </BoardLink>
  );
}

/** On small screens the handle leads back, so these are left out there. */
export const BACK_CLASS =
  "-ml-1 flex h-10 w-fit cursor-pointer items-center gap-2 rounded-md px-1 text-sm font-bold text-muted transition-colors duration-150 hover:text-ink max-lg:hidden";
