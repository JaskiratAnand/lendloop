"use client";

import { api } from "@convex/_generated/api";
import { toast } from "@ui-sdk/react/toast";
import { CATEGORIES, CONDITIONS } from "@convex/lib/catalog";
import { useMutation, useQuery } from "convex/react";
import { useToday } from "@/lib/use-now";
import { AvailabilityLabel } from "../availability-label";
import { ToolPicture } from "../tool-picture";
import { TrustedBadge } from "../trusted-badge";
import { ConfirmButton } from "../ui/confirm-button";
import { EmptyState, ListSkeleton } from "../ui/feedback";
import { Row, RowFacts, RowList } from "../ui/row";

export function AllListings() {
  const today = useToday();
  const tools = useQuery(api.tools.list, { today });
  const removeTool = useMutation(api.tools.removeAsAdmin);

  if (tools === undefined) return <ListSkeleton />;
  if (tools.length === 0) {
    return (
      <EmptyState title="No listings">
        Tools appear here as soon as members list them.
      </EmptyState>
    );
  }
  return (
    <RowList>
      {tools.map((tool) => (
        <Row
          key={tool._id}
          headingLevel="h2"
          picture={<ToolPicture tool={tool} look="bench" />}
          title={tool.name}
          status={
            <AvailabilityLabel availability={tool.availability} today={today} />
          }
          actions={
            <ConfirmButton
              title={`Remove ${tool.name}?`}
              description={`${tool.ownerName}'s listing leaves the wall for good, and open requests for it are declined. A loan that is already approved stays open until the tool is returned.`}
              confirmLabel="Remove listing"
              focusAfter="content"
              onConfirm={async () => {
                await removeTool({ toolId: tool._id });
                toast.success(`${tool.name} is no longer listed`);
              }}
            >
              <span>
                Remove <span className="sr-only">{tool.name}</span>
              </span>
            </ConfirmButton>
          }
        >
          <p className="max-w-prose text-pretty break-words">
            {tool.description}
          </p>
          <RowFacts>
            <span>{CATEGORIES[tool.category]}</span>
            <span>Condition: {CONDITIONS[tool.condition].toLowerCase()}</span>
            <span>From {tool.ownerName}</span>
            {tool.ownerIsTrusted && <TrustedBadge />}
          </RowFacts>
        </Row>
      ))}
    </RowList>
  );
}
