"use client";

import { useBoardUrl } from "@/lib/use-board-url";
import { Logo } from "../logo";
import { EmptyPlaces, WALL_GRID } from "./place";

/** The board before anything hangs on it, in the shape of the real one. */
export function LoadingWall() {
  const { bench } = useBoardUrl();
  return (
    <div className="pegboard min-h-dvh lg:flex">
      <div className="min-w-0 flex-1 px-5 sm:px-8">
        <header className="flex h-16 items-center lg:h-20">
          <Logo href="/tools" />
        </header>
        <p role="status" className="sr-only">
          Loading
        </p>
        <ul aria-hidden className={`mt-24 ${WALL_GRID}`}>
          <EmptyPlaces />
        </ul>
      </div>
      <div
        className={`surface max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:h-16 max-lg:rounded-t-2xl lg:w-[25rem] ${bench === "closed" ? "lg:hidden" : ""}`}
      />
    </div>
  );
}
