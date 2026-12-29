"use client";

import { api } from "@convex/_generated/api";
import { toast } from "@ui-sdk/react/toast";
import { useMutation } from "convex/react";
import type { ListedTool } from "@/lib/use-live";
import { ConfirmButton } from "../ui/confirm-button";
import { BENCH_TITLE_ID } from "./bench";

export function DeleteListing({
  tool,
  onDeleted,
}: {
  tool: Pick<ListedTool, "_id" | "name">;
  onDeleted?: () => void;
}) {
  const removeTool = useMutation(api.tools.remove);
  return (
    <ConfirmButton
      title={`Delete ${tool.name}?`}
      description="It leaves the wall for good, and open requests for it are declined."
      confirmLabel="Delete listing"
      focusAfter={BENCH_TITLE_ID}
      onConfirm={async () => {
        await removeTool({ toolId: tool._id });
        toast.success(`${tool.name} is no longer listed`);
        onDeleted?.();
      }}
    >
      <span>
        Delete <span className="sr-only">{tool.name}</span>
      </span>
    </ConfirmButton>
  );
}
