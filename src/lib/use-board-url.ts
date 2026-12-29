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
  const isWall = pathname === WALL;
  return {
    toolId,
    /** Changes when the bench shows something else. */
    view: toolId ?? pathname,
    isWall,
    bench:
      toolId !== null || !isWall ? "open" : asBenchState(params.get("bench")),
  };
}

type BenchChoice = "open" | "closed";

/** "auto" is open on large screens, where the bench fits next to the wall. */
function asBenchState(choice: string | null): BenchChoice | "auto" {
  return choice === "open" || choice === "closed" ? choice : "auto";
}

/** Stays on the page, so it is instant: the data is already here. */
export function showOnBench(change: {
  tool?: string | null;
  bench?: BenchChoice | null;
}) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(change)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  window.history.pushState(null, "", url);
}

/** A link to another view of the bench that leaves the wall's filters alone. */
export function useBoardHref(path: string, bench?: BenchChoice): string {
  const params = new URLSearchParams(useSearchParams());
  params.delete("tool");
  params.delete("bench");
  if (bench) params.set("bench", bench);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
