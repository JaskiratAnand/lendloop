"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { useState } from "react";
import { ChoiceBar } from "../ui/choice-bar";
import { EmptyState, ListSkeleton } from "../ui/feedback";
import { PageHeader } from "../ui/page-header";
import { AllListings } from "./all-listings";
import { AllLoans } from "./all-loans";
import { AutomationHealth } from "./automation-health";
import { Members } from "./members";

const SECTIONS = {
  loans: "All loans",
  listings: "Listings",
  members: "Members",
  automation: "Automation",
};

export function AdminPanel() {
  const me = useQuery(api.users.me);
  const [section, setSection] = useState<keyof typeof SECTIONS>("loans");

  if (me === undefined) return <ListSkeleton />;
  // Only a courtesy: Convex rejects every admin query and mutation for others.
  if (me.role !== "admin") {
    return (
      <EmptyState title="This page is for admins">
        Ask whoever runs your neighborhood&rsquo;s LendLoop for access.
      </EmptyState>
    );
  }
  return (
    <>
      <PageHeader
        title="Admin"
        description="Loans, listings, members and the health of the automation."
      />
      <ChoiceBar
        label="Admin section"
        options={SECTIONS}
        value={section}
        onChange={setSection}
      />
      <div className="mt-6">
        {section === "loans" && <AllLoans />}
        {section === "listings" && <AllListings />}
        {section === "members" && <Members />}
        {section === "automation" && <AutomationHealth />}
      </div>
    </>
  );
}
