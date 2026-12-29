"use client";

import { api } from "@convex/_generated/api";
import {
  CATEGORIES,
  CONDITIONS,
  LIMITS,
  type Category,
  type Condition,
} from "@convex/lib/catalog";
import { useMutation } from "convex/react";
import { useSubmit } from "@/lib/use-submit";
import type { MyTool } from "./my-listings";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { ErrorMessage } from "./ui/feedback";
import { SelectField, TextAreaField, TextField } from "./ui/field";

/** Creates a listing, or edits one when `tool` is given. */
export function ToolFormDialog({
  tool,
  onClose,
}: {
  tool: MyTool | null;
  onClose: () => void;
}) {
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const { submit, isPending, error } = useSubmit();

  async function save(form: FormData) {
    const fields = {
      name: String(form.get("name")),
      description: String(form.get("description")),
      // The selects only offer catalog keys, and Convex validates them again.
      category: form.get("category") as Category,
      condition: form.get("condition") as Condition,
    };
    const isDone = await submit(() =>
      tool ? updateTool({ toolId: tool._id, ...fields }) : createTool(fields),
    );
    if (isDone) onClose();
  }

  return (
    <Dialog title={tool ? "Edit listing" : "List a tool"} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <TextField
          label="Name"
          name="name"
          required
          maxLength={LIMITS.toolName}
          defaultValue={tool?.name}
          placeholder="Cordless drill, 18V"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Category"
            name="category"
            options={CATEGORIES}
            defaultValue={tool?.category}
          />
          <SelectField
            label="Condition"
            name="condition"
            options={CONDITIONS}
            defaultValue={tool?.condition ?? "good"}
          />
        </div>
        <TextAreaField
          label="Short description"
          name="description"
          required
          maxLength={LIMITS.toolDescription}
          defaultValue={tool?.description}
          placeholder="What is included, and anything to look out for"
        />
        <ErrorMessage message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isPending}>
            {isPending ? "Saving…" : tool ? "Save changes" : "List tool"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
