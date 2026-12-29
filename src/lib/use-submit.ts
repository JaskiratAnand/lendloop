"use client";

import { useState } from "react";
import { getErrorMessage } from "./errors";

/** Runs a mutation with the pending and error state every form here needs. */
export function useSubmit() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: () => Promise<unknown>): Promise<boolean> {
    setIsPending(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (cause) {
      setError(getErrorMessage(cause));
      return false;
    } finally {
      setIsPending(false);
    }
  }

  return { submit, isPending, error, setError };
}
