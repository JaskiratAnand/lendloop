"use client";

import {
  usePaginatedQuery,
  type PaginatedQueryArgs,
  type PaginatedQueryReference,
} from "convex/react";
import { useEffect, useState } from "react";

/**
 * A list that loads a page at a time. The server can return a short or even an
 * empty page while there are more, so this goes on until there is enough to show.
 */
export function usePages<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query>,
  pageSize: number,
) {
  const { results, status, loadMore } = usePaginatedQuery(query, args, {
    initialNumItems: pageSize,
  });
  const [wanted, setWanted] = useState(pageSize);
  const isShort = status === "CanLoadMore" && results.length < wanted;
  useEffect(() => {
    if (isShort) loadMore(pageSize);
  }, [isShort, loadMore, pageSize]);

  return {
    results,
    isLoadingFirst: status === "LoadingFirstPage",
    isLoading: isShort || (status !== "CanLoadMore" && status !== "Exhausted"),
    hasMore: status !== "Exhausted",
    showMore: () => setWanted(results.length + pageSize),
  };
}
