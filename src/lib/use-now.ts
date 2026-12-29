"use client";

import { toIsoDate } from "@convex/lib/dates";
import { useEffect, useState } from "react";

/** The current time, refreshed every minute so "5 minutes ago" stays true. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Today in the neighborhood's time zone, so queries refresh at midnight. */
export function useToday(): string {
  return toIsoDate(useNow());
}
