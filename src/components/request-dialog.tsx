"use client";

import { api } from "@convex/_generated/api";
import { addDays } from "@convex/lib/dates";
import {
  blocksDates,
  findDateProblem,
  MAX_DAYS_AHEAD,
  MAX_LOAN_DAYS,
} from "@convex/lib/loanRules";
import { useMutation } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { formatRange } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";
import type { ListedTool } from "./tools-board";
import { Button, buttonClass } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { ErrorMessage } from "./ui/feedback";
import { TextField } from "./ui/field";

export function RequestDialog({
  tool,
  today,
  onClose,
}: {
  tool: ListedTool;
  today: string;
  onClose: () => void;
}) {
  const requestLoan = useMutation(api.loans.request);
  const { submit, isPending, error } = useSubmit();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isSent, setIsSent] = useState(false);

  // The same rules the server enforces, checked early for a faster answer.
  const dates = { startDate, endDate };
  const isComplete = startDate !== "" && endDate !== "";
  const problem = !isComplete
    ? null
    : (findDateProblem(dates, today) ??
      (tool.bookedRanges.some((range) => blocksDates(range, dates, today))
        ? "The tool is already booked on those dates."
        : null));

  if (isSent) {
    return (
      <Dialog title="Request sent" onClose={onClose}>
        <p className="mb-6 text-muted">
          {tool.ownerName} gets an email now, and you get one as soon as they
          answer.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onClose}>
            Close
          </Button>
          <Link href="/requests" className={buttonClass("primary")}>
            See my requests
          </Link>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Request: ${tool.name}`} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const isDone = await submit(() =>
            requestLoan({ toolId: tool._id, ...dates }),
          );
          setIsSent(isDone);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="From"
            type="date"
            required
            min={today}
            max={addDays(today, MAX_DAYS_AHEAD)}
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value);
              if (endDate < event.target.value) setEndDate(event.target.value);
            }}
          />
          <TextField
            label="To (last day)"
            type="date"
            required
            min={startDate || today}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </div>
        <p className="text-sm text-muted">
          Up to {MAX_LOAN_DAYS} days.
          {tool.bookedRanges.length > 0 &&
            ` Already booked: ${tool.bookedRanges
              .map((range) => formatRange(range.startDate, range.endDate))
              .join(", ")}.`}
        </p>
        <ErrorMessage message={problem ?? error} />
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isPending || problem !== null}
          >
            {isPending ? "Sending…" : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
