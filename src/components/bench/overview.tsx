"use client";

import { daysBetween } from "@convex/lib/dates";
import { isOpen, isOverdue } from "@convex/lib/loanRules";
import { formatDays, formatFirstName } from "@/lib/format";
import { type MyLoan, useLoans, useTools } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import { BoardLink } from "../board-link";
import { ToolPicture } from "../tool-picture";
import { ListSkeleton } from "../ui/feedback";
import { BenchView } from "./bench";
import { LoanList } from "./loan-row";
import { Section } from "./section";

/** Everything that is going on right now. Each section leads to the full view. */
export function Overview() {
  const today = useToday();
  const incoming = useLoans("lender")?.filter(isOpen);
  const mine = useLoans("borrower")?.filter(isOpen);
  const tools = useTools();
  if (!incoming || !mine || !tools) {
    return (
      <BenchView title="Your bench" back={null}>
        <ListSkeleton />
      </BenchView>
    );
  }

  const asking = incoming.filter((loan) => loan.status === "requested");
  const lent = incoming.filter((loan) => loan.status === "approved");
  const late = mine.filter((loan) => isOverdue(loan, today));
  const others = mine.filter((loan) => !isOverdue(loan, today));
  const listedCount = tools.filter((tool) => tool.isMine).length;

  return (
    <BenchView title="Your bench" back={null}>
      <div className="space-y-9">
        {late.map((loan) => (
          <LateAlert key={loan._id} loan={loan} today={today} />
        ))}
        <Section
          title="Incoming requests"
          count={asking.length}
          link={<SeeAll path="/incoming" what="incoming requests" />}
        >
          {asking.length > 0 ? (
            <LoanList loans={asking} party="lender" />
          ) : (
            <Nothing>Nobody is waiting for an answer.</Nothing>
          )}
        </Section>
        {lent.length > 0 && (
          <Section title="Lent to neighbors" count={lent.length}>
            <LoanList loans={lent} party="lender" />
          </Section>
        )}
        <Section
          title="My requests"
          count={others.length}
          link={<SeeAll path="/requests" what="my requests" />}
        >
          {others.length > 0 ? (
            <LoanList loans={others} party="borrower" />
          ) : (
            <Nothing>Pick a tool from the wall to ask for it.</Nothing>
          )}
        </Section>
        <Section
          title="My listings"
          count={listedCount}
          link={<SeeAll path="/listings" what="my listings" />}
        >
          <Nothing>
            {listedCount > 0
              ? "Your tools on the wall. You answer every request yourself."
              : "Got something you use twice a year? List it for your neighbors."}
          </Nothing>
        </Section>
      </div>
    </BenchView>
  );
}

function SeeAll({
  path,
  what,
}: {
  path: "/incoming" | "/requests" | "/listings";
  what: string;
}) {
  return (
    <BoardLink path={path} className="link -my-2 py-2 text-sm font-bold">
      See all <span className="sr-only">{what}</span>
    </BoardLink>
  );
}

function Nothing({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-sm text-pretty text-muted">{children}</p>;
}

function LateAlert({ loan, today }: { loan: MyLoan; today: string }) {
  const { name, email } = loan.otherParty;
  return (
    <div className="flex items-center gap-4 rounded-xl bg-danger p-4 text-white">
      <ToolPicture
        tool={{ name: loan.toolName, category: loan.category }}
        look="alert"
        className="h-14 w-16 shrink-0"
      />
      <div className="min-w-0">
        <p>
          <strong>{loan.toolName}</strong> was due back{" "}
          {formatDays(daysBetween(loan.endDate, today))} ago.{" "}
          {formatFirstName(name)} is waiting for it.
        </p>
        {email && (
          <a
            href={`mailto:${email}`}
            className="link text-sm break-all decoration-white/60"
          >
            {email}
          </a>
        )}
      </div>
    </div>
  );
}
