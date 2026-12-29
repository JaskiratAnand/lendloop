"use client";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { useSubmit } from "@/lib/use-submit";
import { TrustedBadge } from "../trusted-badge";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ErrorMessage, ListSkeleton } from "../ui/feedback";

export function Members() {
  const members = useQuery(api.users.listMembers);
  const setTrustedLender = useMutation(api.users.setTrustedLender);
  const { submit, isPending, error } = useSubmit();

  if (members === undefined) return <ListSkeleton />;
  return (
    <>
      <ErrorMessage message={error} />
      <ul className="divide-y divide-line border-y border-line">
        {members.map((member) => (
          <li
            key={member._id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-semibold">{member.name}</h2>
              <span className="text-sm text-muted">
                {member.listingCount}{" "}
                {member.listingCount === 1 ? "listing" : "listings"}
              </span>
              {member.role === "admin" && <Badge>Admin</Badge>}
              {member.trustedLender && <TrustedBadge />}
            </div>
            <Button
              disabled={isPending}
              onClick={() =>
                submit(() =>
                  setTrustedLender({
                    userId: member._id,
                    trusted: !member.trustedLender,
                  }),
                )
              }
            >
              {member.trustedLender ? "Remove trust" : "Mark as trusted"}
              <span className="sr-only">: {member.name}</span>
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
