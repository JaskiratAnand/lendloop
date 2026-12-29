"use client";

import { api } from "@convex/_generated/api";
import type { Party } from "@convex/lib/loanRules";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useDeferredValue } from "react";
import { useToday } from "./use-now";

export type ListedTool = FunctionReturnType<typeof api.tools.list>[number];
export type MyLoan = FunctionReturnType<typeof api.loans.listMine>[number];

// Convex pushes changes outside of React's transitions, and only transitions
// animate. Deferred, every change glides into place, also a neighbor's.

export function useTools(): ListedTool[] | undefined {
  return useDeferredValue(useQuery(api.tools.list, { today: useToday() }));
}

/** The loans where the signed-in person is on this side of the deal. */
export function useLoans(party: Party): MyLoan[] | undefined {
  const { listIncoming, listMine } = api.loans;
  return useDeferredValue(
    useQuery(party === "lender" ? listIncoming : listMine),
  );
}
