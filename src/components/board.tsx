"use client";

import { useEffect, useRef } from "react";
import { focusFirst } from "@/lib/focus";
import { useBoardUrl } from "@/lib/use-board-url";
import { useLoans } from "@/lib/use-live";
import { usePickedTool, useWall } from "@/lib/use-wall";
import {
  Bench,
  BENCH_HANDLE_ID,
  BENCH_OPENER_ID,
  BENCH_TITLE_ID,
  BenchOpener,
} from "./bench/bench";
import { CloseUp } from "./bench/close-up";
import { Header } from "./header";
import { SkipLink } from "./skip-link";
import { Wall, WALL_LIST_ID } from "./wall/wall";

/** The opener is only there while the bench is closed. */
const BENCH_IDS = [BENCH_OPENER_ID, BENCH_TITLE_ID, BENCH_HANDLE_ID];

/** The wall on one side, and on the bench a picked tool or the current page. */
export function Board({ children }: { children: React.ReactNode }) {
  const { toolId, bench } = useBoardUrl();
  const wall = useWall();
  const picked = usePickedTool(toolId, wall.tools);
  useFocusFollowsView();
  return (
    // Clipped, because a closed bench waits next to the screen.
    <div
      className="pegboard min-h-dvh overflow-x-clip lg:flex"
      {...useFocusStays()}
    >
      <SkipLink targets={BENCH_IDS}>Skip to your bench</SkipLink>
      <div className="min-w-0 flex-1 px-5 pb-28 sm:px-8 lg:pb-12">
        <Header>{bench === "closed" && <BenchOpener />}</Header>
        {/* On small screens the open bench covers the wall, so it must not keep
            the focus. It stays in sight until the bench has slid over it. */}
        <main
          className={
            bench === "open"
              ? "max-lg:invisible max-lg:transition-[visibility] max-lg:duration-500"
              : undefined
          }
        >
          <Wall {...wall} />
        </main>
      </div>
      <Bench>{toolId ? <CloseUp tool={picked} /> : children}</Bench>
    </div>
  );
}

/**
 * What was clicked is often gone after the bench changed, so the focus moves to
 * the new view's title, or back to the tool that was put back on the wall.
 */
function useFocusFollowsView() {
  const { view, toolId } = useBoardUrl();
  const previous = useRef({ view, toolId });

  useEffect(() => {
    const { view: oldView, toolId: oldToolId } = previous.current;
    if (oldView === view) return;
    previous.current = { view, toolId };

    const isPutBack = oldToolId && !toolId;
    if (isPutBack && focusFirst([`peg-${oldToolId}`])) return;
    focusFirst(BENCH_IDS, { preventScroll: true });
  }, [view, toolId]);
}

/**
 * Neighbors change the board too. When a tool or request goes away while it has
 * the focus, the focus stays close by and does not fall out of the page. The
 * buttons that open and close the bench also go away, by being used.
 */
function useFocusStays() {
  const last = useRef<{ element: Element; isOnWall: boolean }>(null);
  // With the tools in `Board`, this is everything that can take something away.
  useLoans("lender");
  useLoans("borrower");

  useEffect(() => {
    if (!last.current || last.current.element.isConnected) return;
    const { isOnWall } = last.current;
    last.current = null;
    if (document.activeElement !== document.body) return;
    focusFirst(isOnWall ? [WALL_LIST_ID] : BENCH_IDS, { preventScroll: true });
  });

  return {
    onFocus: ({ target }: React.FocusEvent) => {
      last.current = {
        element: target,
        isOnWall: target.closest("main") !== null,
      };
    },
    // React sends no blur for elements that it removes, which is the point.
    onBlur: () => {
      last.current = null;
    },
  };
}
