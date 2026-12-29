"use client";

import { useSearchParams } from "next/navigation";

/** A choice kept in the URL, so it survives a reload and can be shared. */
export function useUrlChoice<Value extends string>(
  name: string,
  options: Record<Value, string>,
  fallback: NoInfer<Value>,
): [Value, (value: Value) => void] {
  const inUrl = useSearchParams().get(name);
  const value =
    inUrl !== null && Object.hasOwn(options, inUrl)
      ? (inUrl as Value)
      : fallback;

  function choose(next: Value) {
    const url = new URL(window.location.href);
    if (next === fallback) url.searchParams.delete(name);
    else url.searchParams.set(name, next);
    window.history.replaceState(null, "", url);
  }

  return [value, choose];
}
