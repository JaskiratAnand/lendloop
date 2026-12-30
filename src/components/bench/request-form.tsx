"use client";

import { api } from "@convex/_generated/api";
import { daysBetween } from "@convex/lib/dates";
import {
  findDateProblem,
  getLastEndDate,
  getLastStartDate,
  MAX_LOAN_DAYS,
  occupiedUntil,
} from "@convex/lib/loanRules";
import { useMutation } from "convex/react";
import { useState } from "react";
import {
  formatDay,
  formatDays,
  formatFirstName,
  formatRange,
} from "@/lib/format";
import type { ListedTool } from "@/lib/use-live";
import { useSubmit } from "@/lib/use-submit";
import { DateRangeCalendar, type DateRange } from "../date-range-calendar";
import { Button } from "../ui/button";
import { ErrorMessage } from "../ui/feedback";

/** Picks the days and asks the owner. */
export function RequestForm({
  tool,
  today,
  onSent,
}: {
  tool: ListedTool;
  today: string;
  onSent: () => void;
}) {
  const requestLoan = useMutation(api.loans.request);
  const { submit, isPending, error, setError } = useSubmit();
  const [dates, setDates] = useState<DateRange | null>(null);
  const [firstDay, setFirstDay] = useState<string | null>(null);

  const lastStartDay = getLastStartDate(today);

  async function send() {
    if (firstDay) {
      setError("Pick the last day too. For one day, pick the same day again.");
      return;
    }
    if (!dates) {
      setError("Pick the first and last day in the calendar.");
      return;
    }
    // The server decides. Asking the same rule here gives a faster answer.
    const problem = findDateProblem(dates, today);
    if (problem) {
      setError(problem);
      return;
    }
    if (await submit(() => requestLoan({ toolId: tool._id, ...dates }))) {
      onSent();
    }
  }

  let picked = `Pick the first and last day, up to ${MAX_LOAN_DAYS} days`;
  if (firstDay) {
    picked = `From ${formatDay(firstDay)}. Now pick the last day`;
  } else if (dates) {
    const length = daysBetween(dates.startDate, dates.endDate) + 1;
    picked = `${formatRange(dates.startDate, dates.endDate)}, ${formatDays(length)}`;
  }

  return (
    <form
      aria-label={`Ask for ${tool.name}`}
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <DateRangeCalendar
        value={dates}
        onChange={(range) => {
          setDates(range);
          setError(null);
        }}
        onStart={(day, details) => {
          const problem =
            day && findDateProblem({ startDate: day, endDate: day }, today);
          setError(problem || null);
          if (problem) details.cancel();
          else setFirstDay(day);
        }}
        today={today}
        firstDay={firstDay}
        lastStartDay={lastStartDay}
        lastEndDay={getLastEndDate(lastStartDay)}
        maxDays={MAX_LOAN_DAYS}
        booked={tool.bookedRanges.map((range) => ({
          from: range.startDate,
          to: occupiedUntil(range, today),
        }))}
      />
      {tool.bookedRanges.length > 0 && (
        <p className="text-sm text-muted">
          Crossed-out days are already booked.
        </p>
      )}
      <p aria-live="polite" className="font-bold">
        <span key={picked} className="inline-block animate-roll">
          {picked}
        </span>
      </p>
      <ErrorMessage message={error} />
      <div className="grid">
        <Button
          type="submit"
          variant="primary"
          size="normal"
          disabled={isPending}
        >
          {isPending
            ? "Asking…"
            : `Ask ${formatFirstName(tool.ownerName)} for it`}
        </Button>
      </div>
    </form>
  );
}
