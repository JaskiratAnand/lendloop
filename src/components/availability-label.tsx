import type { Availability } from "@convex/lib/loanRules";
import { formatDay } from "@/lib/format";

/** Where a tool is, for lists without the wall next to them. */
export function AvailabilityLabel({
  availability,
  today,
}: {
  availability: Availability;
  today: string;
}) {
  if (availability.status === "on_loan") {
    return (
      <p>
        <span className="font-bold">On loan</span>{" "}
        <span className="text-muted">
          {availability.dueBack < today
            ? "Return is late"
            : `Until ${formatDay(availability.dueBack)}`}
        </span>
      </p>
    );
  }
  return (
    <p>
      <span className="font-bold text-board">Available</span>{" "}
      {availability.reservedFrom && (
        <span className="text-muted">
          Booked from {formatDay(availability.reservedFrom)}
        </span>
      )}
    </p>
  );
}
