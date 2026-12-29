import {
  CATEGORIES,
  CONDITIONS,
  type Category,
  type Condition,
} from "@convex/lib/catalog";
import type { Availability } from "@convex/lib/loanRules";
import { AvailabilityLabel } from "./availability-label";
import { ToolTile } from "./tool-tile";

type Tool = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  availability: Availability;
};

/** One tool in a list. `owner` and `children` (actions) depend on the page. */
export function ToolRow({
  tool,
  today,
  owner,
  children,
}: {
  tool: Tool;
  today: string;
  owner?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-3 py-5 sm:flex-nowrap">
      <ToolTile
        category={tool.category}
        isOut={tool.availability.status === "on_loan"}
      />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-semibold">{tool.name}</h2>
          <AvailabilityLabel availability={tool.availability} today={today} />
        </div>
        <p className="mt-1 max-w-prose text-sm break-words">
          {tool.description}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span>
            {CATEGORIES[tool.category]},{" "}
            {CONDITIONS[tool.condition].toLowerCase()}
          </span>
          {owner}
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-1 pl-16 sm:w-auto sm:pl-0">
        {children}
      </div>
    </li>
  );
}
