"use client";

import { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/catalog";
import { useQuery } from "convex/react";
import { useDeferredValue, useMemo, useState } from "react";
import type { ListedTool } from "./use-live";
import { useToday } from "./use-now";
import { usePages } from "./use-pages";
import { useUrlChoice } from "./use-url-choice";

export const CATEGORY_FILTERS = { all: "Everything", ...CATEGORIES };
export const AVAILABILITY_FILTERS = { any: "Any", now: "Available now" };

const PAGE_SIZE = 60;

export function useWallFilters() {
  const [category, setCategory] = useUrlChoice(
    "category",
    CATEGORY_FILTERS,
    "all",
  );
  const [available, setAvailable] = useUrlChoice(
    "available",
    AVAILABILITY_FILTERS,
    "any",
  );
  return { category, setCategory, available, setAvailable };
}

export type WallTools = ReturnType<typeof useWall>;

/** The tools that match the filters. Deferred, like everything in use-live. */
export function useWall() {
  const today = useToday();
  const { category, available } = useWallFilters();
  const isFiltered = category !== "all" || available === "now";
  const { results, isLoadingFirst, isLoading, hasMore, showMore } = usePages(
    api.tools.list,
    {
      today,
      ...(category !== "all" && { category }),
      ...(available === "now" && { onlyAvailable: true }),
    },
    PAGE_SIZE,
  );

  // Another filter is another query. Until it answers, what already hangs there
  // and matches stays, so the wall does not go blank in between.
  const [latest, setLatest] = useState<ListedTool[]>();
  if (!isLoadingFirst && latest !== results) setLatest(results);
  const known = isLoadingFirst ? latest : results;

  const wall = useMemo(
    () => ({
      tools: known?.filter(
        (tool) =>
          (category === "all" || tool.category === category) &&
          (available === "any" || tool.availability.status === "available"),
      ),
      isFiltered,
      isLoading,
      hasMore,
    }),
    [known, category, available, isFiltered, isLoading, hasMore],
  );
  return { ...useDeferredValue(wall), showMore };
}

/**
 * The tool that the URL names: `null` if it is gone, `undefined` while loading.
 * It has its own query, because it may not be on a page that is loaded. If it
 * is, it shows at once, and glides from the wall to the bench.
 */
export function usePickedTool(
  toolId: string | null,
  onWall: ListedTool[] | undefined,
): ListedTool | null | undefined {
  const today = useToday();
  const found = useQuery(api.tools.get, toolId ? { toolId, today } : "skip");
  const answer = useDeferredValue(
    useMemo(() => ({ toolId, tool: found }), [toolId, found]),
  );
  return answer.toolId === toolId && answer.tool !== undefined
    ? answer.tool
    : onWall?.find((tool) => tool._id === toolId);
}
