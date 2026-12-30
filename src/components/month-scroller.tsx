"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { formatMonth } from "@/lib/format";
import { Button } from "./ui/button";

/**
 * Months side by side, with one in sight. They scroll by swipe, by button, and
 * by themselves when the focus moves to a day in another month. That last part
 * rules out ui-sdk's Carousel, which makes everything out of sight inert.
 */
export function MonthScroller({
  months,
  children,
}: {
  /** Like "2026-06". */
  months: string[];
  /** One element for each month. */
  children: React.ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  /** Where a button is scrolling to, so that quick presses add up. */
  const target = useRef<number | null>(null);
  const [index, setIndex] = useState(0);

  function turn(step: 1 | -1) {
    const next = (target.current ?? index) + step;
    if (!scroller.current || !months[next]) return;
    target.current = next;
    scroller.current.scrollTo({ left: next * scroller.current.clientWidth });
  }

  function follow({ currentTarget }: React.UIEvent<HTMLElement>) {
    const position = currentTarget.scrollLeft / currentTarget.clientWidth;
    setIndex(Math.round(position));
    if (target.current !== null && Math.abs(position - target.current) < 0.02) {
      target.current = null;
    }
  }

  function forgetTarget() {
    target.current = null;
  }

  return (
    <>
      <div className="mb-2 flex items-center">
        <p aria-live="polite" className="sr-only">
          {formatMonth(months[index]!)}
        </p>
        {/* All names on one roll, which turns the way the months scroll. */}
        <div
          aria-hidden
          className="mr-auto h-lh overflow-hidden text-lg font-extrabold"
        >
          <div
            className="transition-[translate] duration-300 ease-out"
            style={{ translate: `0 ${-index}lh` }}
          >
            {months.map((month) => (
              <div key={month}>{formatMonth(month)}</div>
            ))}
          </div>
        </div>
        <Button
          variant="quiet"
          aria-label="Previous month"
          disabled={index === 0}
          onClick={() => turn(-1)}
        >
          <ChevronLeft size={20} aria-hidden />
        </Button>
        <Button
          variant="quiet"
          aria-label="Next month"
          disabled={index === months.length - 1}
          onClick={() => turn(1)}
        >
          <ChevronRight size={20} aria-hidden />
        </Button>
      </div>
      <div
        ref={scroller}
        onScroll={follow}
        onPointerDown={forgetTarget}
        onWheel={forgetTarget}
        onFocus={forgetTarget}
        className="months"
      >
        {children}
      </div>
    </>
  );
}
