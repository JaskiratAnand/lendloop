"use client";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { useToday } from "@/lib/use-now";
import { useSubmit } from "@/lib/use-submit";
import { ToolRow } from "../tool-row";
import { ConfirmButton } from "../ui/confirm-button";
import { EmptyState, ErrorMessage, ListSkeleton } from "../ui/feedback";

export function AllListings() {
  const today = useToday();
  const tools = useQuery(api.tools.list, { today });
  const removeTool = useMutation(api.tools.removeAsAdmin);
  const { submit, isPending, error } = useSubmit();

  if (tools === undefined) return <ListSkeleton />;
  if (tools.length === 0) {
    return (
      <EmptyState title="No listings">
        Tools appear here as soon as members list them.
      </EmptyState>
    );
  }
  return (
    <>
      <ErrorMessage message={error} />
      <ul className="divide-y divide-line border-y border-line">
        {tools.map((tool) => (
          <ToolRow
            key={tool._id}
            tool={tool}
            today={today}
            owner={<span>Lent by {tool.ownerName}</span>}
          >
            <ConfirmButton
              label="Remove"
              confirmLabel="Remove listing"
              disabled={isPending}
              onConfirm={() => submit(() => removeTool({ toolId: tool._id }))}
            />
          </ToolRow>
        ))}
      </ul>
    </>
  );
}
