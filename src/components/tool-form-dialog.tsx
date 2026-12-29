"use client";

import { api } from "@convex/_generated/api";
import {
  CATEGORIES,
  CONDITIONS,
  LIMITS,
  type Category,
  type Condition,
} from "@convex/lib/catalog";
import { toast } from "@ui-sdk/react/toast";
import { useMutation } from "convex/react";
import { useSubmit } from "@/lib/use-submit";
import type { ListedTool } from "@/lib/use-live";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { ErrorMessage } from "./ui/feedback";
import { SelectField, TextAreaField, TextField } from "./ui/field";

type EditableTool = Pick<
  ListedTool,
  "_id" | "name" | "category" | "condition" | "description"
>;

/** Creates a listing, or edits one when `tool` is given. */
export function ToolFormDialog({
  tool,
  trigger,
  triggerVariant = "secondary",
}: {
  tool: EditableTool | null;
  trigger: React.ReactNode;
  triggerVariant?: "primary" | "secondary" | "board";
}) {
  return (
    <Dialog
      trigger={trigger}
      triggerVariant={triggerVariant}
      title={tool ? "Edit listing" : "List a tool"}
    >
      {(close) => <ToolForm tool={tool} onClose={close} />}
    </Dialog>
  );
}

function ToolForm({
  tool,
  onClose,
}: {
  tool: EditableTool | null;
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
    if (!isDone) return;
    onClose();
    toast.success(
      tool ? "Changes saved" : `${fields.name} is on the wall`,
      tool ? undefined : { description: "Neighbors can ask for it now." },
    );
  }

  return (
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
        missing="Give the tool a name."
        maxLength={LIMITS.toolName}
        defaultValue={tool?.name}
        placeholder="Cordless drill, 18V"
      />
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <SelectField
          label="Category"
          name="category"
          options={CATEGORIES}
          missing="Pick a category."
          defaultValue={tool?.category}
        />
        <SelectField
          label="Condition"
          name="condition"
          options={CONDITIONS}
          missing="Pick a condition."
          defaultValue={tool?.condition}
        />
      </div>
      <TextAreaField
        label="Short description"
        name="description"
        missing="Add a short description."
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
  );
}
