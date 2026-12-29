"use client";

import { api } from "@convex/_generated/api";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useQuery } from "convex/react";
import { useUrlChoice } from "@/lib/use-url-choice";
import { EmptyState, ListSkeleton } from "../ui/feedback";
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
type Section = keyof typeof SECTIONS;

const CONTENT: Record<Section, React.ComponentType> = {
  loans: AllLoans,
  listings: AllListings,
  members: Members,
  automation: AutomationHealth,
};

export function AdminPanel() {
  const me = useQuery(api.users.me);
  const [section, setSection] = useUrlChoice("section", SECTIONS, "loans");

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
    <Tabs
      value={section}
      onValueChange={(next) => next && setSection(next as Section)}
    >
      <TabsList
        aria-label="Admin sections"
        className="flex-wrap gap-x-4 sm:gap-x-6"
      >
        {Object.entries(SECTIONS).map(([value, label]) => (
          <TabsTab
            key={value}
            value={value}
            className="px-0 text-base font-bold whitespace-nowrap"
          >
            {label}
          </TabsTab>
        ))}
      </TabsList>
      {Object.entries(CONTENT).map(([value, Content]) => (
        <TabsPanel key={value} value={value} className="pt-6 text-base">
          <Content />
        </TabsPanel>
      ))}
    </Tabs>
  );
}
