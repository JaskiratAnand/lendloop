"use client";

import { api } from "@convex/_generated/api";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { useMutation } from "convex/react";
import { usePages } from "@/lib/use-pages";
import { useSubmit } from "@/lib/use-submit";
import { Badge } from "../ui/badge";
import { ErrorMessage, ListSkeleton } from "../ui/feedback";
import { ShowMore } from "../ui/show-more";

const PAGE_SIZE = 50;

export function Members() {
  const pages = usePages(api.users.listMembers, {}, PAGE_SIZE);
  const setTrustedLender = useMutation(api.users.setTrustedLender);
  const { submit, error } = useSubmit();

  if (pages.isLoadingFirst) return <ListSkeleton />;
  return (
    <>
      <p className="mb-6 max-w-prose text-pretty text-muted">
        Trusted Lenders get a badge next to their name wherever neighbors see
        their tools.
      </p>
      <ErrorMessage message={error} />
      <ul className="divide-y divide-line border-y border-line">
        {pages.results.map((member) => (
          <li
            key={member._id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"
          >
            <div>
              <h2 className="flex items-center gap-2 font-bold">
                {member.name}
                {member.role === "admin" && <Badge>Admin</Badge>}
              </h2>
              <p className="text-sm text-muted tabular-nums">
                {member.listingCount}{" "}
                {member.listingCount === 1 ? "listing" : "listings"}
              </p>
            </div>
            <Field className="flex-row items-center">
              <FieldLabel className="cursor-pointer text-sm">
                Trusted Lender <span className="sr-only">{member.name}</span>
              </FieldLabel>
              <Switch
                checked={member.trustedLender}
                onCheckedChange={(trusted) =>
                  void submit(() =>
                    setTrustedLender({ userId: member._id, trusted }),
                  )
                }
              >
                <SwitchThumb />
              </Switch>
            </Field>
          </li>
        ))}
      </ul>
      <ShowMore pages={pages}>Show older members</ShowMore>
    </>
  );
}
