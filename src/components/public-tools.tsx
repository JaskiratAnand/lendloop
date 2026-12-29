"use client";

import type { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/catalog";
import { usePreloadedQuery, type Preloaded } from "convex/react";
import { ToolTile } from "./tool-tile";
import { EmptyState } from "./ui/feedback";

export function PublicTools({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.tools.listPublic>;
}) {
  const tools = usePreloadedQuery(preloaded);

  if (tools.length === 0) {
    return (
      <EmptyState title="Every tool is out right now">
        Sign in to see when they are due back, or to list one of your own.
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-x-10 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
      {/* The public query returns no IDs, so the position is the only key. */}
      {tools.map((tool, index) => (
        <li
          key={index}
          className="flex items-center gap-4 border-b border-line py-4"
        >
          <ToolTile category={tool.category} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{tool.name}</p>
            <p className="text-sm text-muted">{CATEGORIES[tool.category]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
