"use client";

import { api } from "@convex/_generated/api";
import type { Party } from "@convex/lib/loanRules";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useDeferredValue } from "react";
import { useToday } from "./use-now";

export type ListedTool = NonNullable<FunctionReturnType<typeof api.tools.get>>;
export type MyLoan = FunctionReturnType<typeof api.loans.listMine>[number];

// Convex pushes changes outside of React's transitions, and only transitions
// animate. Deferred, every change glides into place, also a neighbor's.

/** What the signed-in person has listed. */
export function useMyTools() {
  return useDeferredValue(useQuery(api.tools.listMine, { today: useToday() }));
}

/** The loans where the signed-in person is on this side of the deal. */
export function useLoans(party: Party): MyLoan[] | undefined {
  const { listIncoming, listMine } = api.loans;
  return useDeferredValue(
    useQuery(party === "lender" ? listIncoming : listMine),
  );
}
