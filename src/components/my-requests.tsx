"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import Link from "next/link";
import { MyLoans } from "./my-loans";
import { EmptyState } from "./ui/feedback";
import { PageHeader } from "./ui/page-header";

export function MyRequests() {
  return (
    <>
      <PageHeader
        title="My requests"
        description="Tools you asked to borrow. Contact details appear once a request is approved."
      />
      <MyLoans
        party="borrower"
        loans={useQuery(api.loans.listMine)}
        empty={
          <EmptyState title="You have not requested anything yet">
            <Link href="/tools" className="font-semibold text-ink underline">
              Find a tool to borrow
            </Link>
          </EmptyState>
        }
      />
    </>
  );
}
