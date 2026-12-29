"use client";

import { focusFirst } from "@/lib/focus";

/** Leads keyboard users past what repeats on every page. */
export function SkipLink({
  targets,
  children,
}: {
  /** IDs, best first. The next one is used while the one before is hidden. */
  targets: string[];
  children: React.ReactNode;
}) {
  return (
    <a
      href={`#${targets[0]}`}
      onClick={(event) => {
        event.preventDefault();
        focusFirst(targets);
      }}
      className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-white px-4 py-2 text-sm font-bold text-ink transition-transform duration-150 focus:translate-y-0"
    >
      {children}
    </a>
  );
}
