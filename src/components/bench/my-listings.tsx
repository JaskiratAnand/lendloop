"use client";

import { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/catalog";
import { useQuery } from "convex/react";
import { Plus } from "lucide-react";
import { useDeferredValue, ViewTransition } from "react";
import { useToday } from "@/lib/use-now";
import { AvailabilityLabel } from "../availability-label";
import { ToolFormDialog } from "../tool-form-dialog";
import { ToolPicture } from "../tool-picture";
import { EmptyState, ListSkeleton } from "../ui/feedback";
import { Row, RowList } from "../ui/row";
import { BenchView } from "./bench";
import { DeleteListing } from "./delete-listing";

const listATool = (
  <ToolFormDialog
    tool={null}
    triggerVariant="primary"
    trigger={
      <>
        <Plus aria-hidden />
        <span>List a tool</span>
      </>
    }
  />
);

export function MyListings() {
  const today = useToday();
  const tools = useDeferredValue(useQuery(api.tools.listMine, { today }));

  return (
    <BenchView title="My listings" action={!!tools?.length && listATool}>
      {tools === undefined ? (
        <ListSkeleton />
      ) : tools.length === 0 ? (
        <EmptyState title="You have not listed anything yet" action={listATool}>
          Start with something you use twice a year: a drill, a ladder, a tent.
          You answer every request yourself.
        </EmptyState>
      ) : (
        <RowList>
          {tools.map((tool) => (
            <ViewTransition key={tool._id}>
              <Row
                headingLevel="h3"
                picture={<ToolPicture tool={tool} look="bench" />}
                title={tool.name}
                actions={
                  <>
                    <ToolFormDialog
                      tool={tool}
                      trigger={
                        <span>
                          Edit <span className="sr-only">{tool.name}</span>
                        </span>
                      }
                    />
                    <DeleteListing tool={tool} />
                  </>
                }
              >
                <p className="text-muted">{CATEGORIES[tool.category]}</p>
                <AvailabilityLabel
                  availability={tool.availability}
                  today={today}
                />
              </Row>
            </ViewTransition>
          ))}
        </RowList>
      )}
    </BenchView>
  );
}
