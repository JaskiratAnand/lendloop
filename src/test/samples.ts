import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { FunctionReturnType } from "convex/server";

export type Tool = NonNullable<FunctionReturnType<typeof api.tools.get>>;
export type Loan = FunctionReturnType<typeof api.loans.listMine>[number];

/** Tests run on 2026-06-15. */
export function sampleTool(overrides: Partial<Tool> = {}): Tool {
  const name = overrides.name ?? "Cordless drill";
  return {
    _id: name as Id<"tools">,
    name,
    category: "power_tools",
    condition: "good",
    description: "Two batteries and a charger.",
    availability: { status: "available", reservedFrom: null },
    bookedRanges: [],
    isMine: false,
    ownerName: "Priya S.",
    ownerIsTrusted: false,
    ...overrides,
  };
}

export function sampleLoan(overrides: Partial<Loan> = {}): Loan {
  const toolName = overrides.toolName ?? "Cordless drill";
  return {
    _id: `loan of ${toolName}` as Id<"loans">,
    _creationTime: Date.parse("2026-06-15T10:00:00Z"),
    toolId: toolName as Id<"tools">,
    toolName,
    category: "power_tools",
    startDate: "2026-06-20",
    endDate: "2026-06-22",
    status: "requested",
    pickup: "clear",
    activity: [],
    otherParty: { name: "Mia L.", isTrustedLender: false, email: null },
    ...overrides,
  };
}
