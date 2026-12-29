import type { Availability } from "@convex/lib/loanRules";
import { formatDay } from "@/lib/format";
import { Badge } from "./ui/badge";

export function AvailabilityLabel({
  availability,
  today,
}: {
  availability: Availability;
  today: string;
}) {
  if (availability.status === "on_loan") {
    return (
      <Badge>
        {availability.dueBack < today
          ? "On loan, return is late"
          : `On loan until ${formatDay(availability.dueBack)}`}
      </Badge>
    );
  }
  return (
    <Badge tone="ok">
      {availability.reservedFrom
        ? `Available, booked from ${formatDay(availability.reservedFrom)}`
        : "Available"}
    </Badge>
  );
}
