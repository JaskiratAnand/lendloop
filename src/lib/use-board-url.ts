"use client";

import { usePathname, useSearchParams } from "next/navigation";

const WALL = "/tools";

/**
 * What the board shows lives in the URL, so a reload, the Back button and a
 * shared link all work: `?tool=` is the tool being looked at, and the path is
 * what lies on the bench.
 */
export function useBoardUrl() {
  const pathname = usePathname();
  const params = useSearchParams();
  const toolId = params.get("tool");
  return {
    toolId,
    /** Changes when the bench shows something else. */
    view: toolId ?? pathname,
    isWall: pathname === WALL,
    /** Only matters on small screens, where the bench covers the wall. */
    isBenchOpen:
      toolId !== null || pathname !== WALL || params.get("bench") === "open",
  };
}

/** Stays on the page, so it is instant: the data is already here. */
export function showOnBench(change: {
  tool?: string | null;
  bench?: "open" | null;
}) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(change)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  window.history.pushState(null, "", url);
}

/** A link to another view of the bench that leaves the wall's filters alone. */
export function useBoardHref(path: string, bench?: "open"): string {
  const params = new URLSearchParams(useSearchParams());
  params.delete("tool");
  params.delete("bench");
  if (bench) params.set("bench", bench);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
