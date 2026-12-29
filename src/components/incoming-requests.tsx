"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { MyLoans } from "./my-loans";
import { EmptyState } from "./ui/feedback";
import { PageHeader } from "./ui/page-header";

export function IncomingRequests() {
  return (
    <>
      <PageHeader
        title="Incoming requests"
        description="What neighbors want to borrow from you. Mark a loan as returned when the tool is back in your hands."
      />
      <MyLoans
        party="lender"
        loans={useQuery(api.loans.listIncoming)}
        empty={
          <EmptyState title="No requests yet">
            When a neighbor asks for one of your tools, you get an email and can
            answer here.
          </EmptyState>
        }
      />
    </>
  );
}
