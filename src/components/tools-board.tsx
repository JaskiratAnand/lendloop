"use client";

import { api } from "@convex/_generated/api";
import { CATEGORIES, type Category } from "@convex/lib/catalog";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";
import { useToday } from "@/lib/use-now";
import { RequestDialog } from "./request-dialog";
import { ToolRow } from "./tool-row";
import { TrustedBadge } from "./trusted-badge";
import { Button } from "./ui/button";
import { ChoiceBar } from "./ui/choice-bar";
import { EmptyState, ListSkeleton } from "./ui/feedback";
import { PageHeader } from "./ui/page-header";

export type ListedTool = FunctionReturnType<typeof api.tools.list>[number];

const FILTERS = { all: "All", ...CATEGORIES };

export function ToolsBoard() {
  const today = useToday();
  const [filter, setFilter] = useState<Category | "all">("all");
  const [requested, setRequested] = useState<ListedTool | null>(null);
  const tools = useQuery(api.tools.list, {
    today,
    category: filter === "all" ? undefined : filter,
  });

  return (
    <>
      <PageHeader
        title="Tools"
        description="Everything your neighbors are willing to lend."
      />
      <ChoiceBar
        label="Filter by category"
        options={FILTERS}
        value={filter}
        onChange={setFilter}
      />
      <div className="mt-6">
        {tools === undefined ? (
          <ListSkeleton />
        ) : tools.length === 0 ? (
          <EmptyState title="Nothing here yet">
            Got one to share?{" "}
            <Link href="/listings" className="font-semibold text-ink underline">
              List a tool
            </Link>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {tools.map((tool) => (
              <ToolRow
                key={tool._id}
                tool={tool}
                today={today}
                owner={
                  <>
                    <span>
                      {tool.isMine ? "Your tool" : `Lent by ${tool.ownerName}`}
                    </span>
                    {tool.ownerIsTrusted && <TrustedBadge />}
                  </>
                }
              >
                {!tool.isMine && (
                  <Button onClick={() => setRequested(tool)}>
                    Request
                    <span className="sr-only"> {tool.name}</span>
                  </Button>
                )}
              </ToolRow>
            ))}
          </ul>
        )}
      </div>
      {requested && (
        <RequestDialog
          tool={requested}
          today={today}
          onClose={() => setRequested(null)}
        />
      )}
    </>
  );
}
