"use client";

import { api } from "@convex/_generated/api";
import { daysBetween, toIsoDate } from "@convex/lib/dates";
import { usePaginatedQuery } from "convex/react";
import { formatDays, formatRange } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { EmailLog } from "../email-log";
import { LoanBadge } from "../loan-badge";
import { ToolPicture } from "../tool-picture";
import { Button } from "../ui/button";
import { EmptyState, ListSkeleton } from "../ui/feedback";
import { Row, RowList } from "../ui/row";

const PAGE_SIZE = 50;

export function AllLoans() {
  const now = useNow();
  const {
    results: loans,
    status,
    loadMore,
  } = usePaginatedQuery(api.loans.listAll, {}, { initialNumItems: PAGE_SIZE });

  if (status === "LoadingFirstPage") return <ListSkeleton />;
  if (loans.length === 0) {
    return (
      <EmptyState title="No loans yet">
        Every request between members shows up here.
      </EmptyState>
    );
  }
  return (
    <>
      <RowList>
        {loans.map((loan) => (
          <Row
            key={loan._id}
            headingLevel="h2"
            picture={
              <ToolPicture
                tool={{ name: loan.toolName, category: loan.category }}
                look="bench"
              />
            }
            title={loan.toolName}
            status={<LoanBadge loan={loan} today={toIsoDate(now)} />}
          >
            <p>
              From {loan.lenderName} to {loan.borrowerName}
            </p>
            <p className="text-muted">
              {formatRange(loan.startDate, loan.endDate)} (
              {formatDays(daysBetween(loan.startDate, loan.endDate) + 1)})
            </p>
            <EmailLog emails={loan.activity} now={now} />
          </Row>
        ))}
      </RowList>
      {status !== "Exhausted" && (
        <div className="mt-6 flex justify-center">
          <Button
            disabled={status === "LoadingMore"}
            onClick={() => loadMore(PAGE_SIZE)}
          >
            {status === "LoadingMore" ? "Loading…" : "Show older loans"}
          </Button>
        </div>
      )}
    </>
  );
}
