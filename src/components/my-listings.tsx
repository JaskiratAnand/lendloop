"use client";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useToday } from "@/lib/use-now";
import { useSubmit } from "@/lib/use-submit";
import { ToolFormDialog } from "./tool-form-dialog";
import { ToolRow } from "./tool-row";
import { Button } from "./ui/button";
import { ConfirmButton } from "./ui/confirm-button";
import { EmptyState, ErrorMessage, ListSkeleton } from "./ui/feedback";
import { PageHeader } from "./ui/page-header";

export type MyTool = FunctionReturnType<typeof api.tools.listMine>[number];

export function MyListings() {
  const today = useToday();
  const tools = useQuery(api.tools.listMine, { today });
  const removeTool = useMutation(api.tools.remove);
  const { submit, isPending, error } = useSubmit();
  const [editing, setEditing] = useState<MyTool | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="My listings"
        description="The tools you are willing to lend."
      >
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus size={18} aria-hidden />
          List a tool
        </Button>
      </PageHeader>
      <ErrorMessage message={error} />
      {tools === undefined ? (
        <ListSkeleton />
      ) : tools.length === 0 ? (
        <EmptyState title="You have not listed anything yet">
          Start with something you use twice a year: a drill, a ladder, a tent.
          You approve every request yourself.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {tools.map((tool) => (
            <ToolRow key={tool._id} tool={tool} today={today}>
              <Button onClick={() => setEditing(tool)}>
                Edit<span className="sr-only"> {tool.name}</span>
              </Button>
              <ConfirmButton
                label="Delete"
                confirmLabel="Delete listing"
                disabled={isPending}
                onConfirm={() => submit(() => removeTool({ toolId: tool._id }))}
              />
            </ToolRow>
          ))}
        </ul>
      )}
      {editing && (
        <ToolFormDialog
          tool={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
