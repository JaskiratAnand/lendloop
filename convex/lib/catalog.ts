/** Shared by the Convex validators and the UI, so the two cannot drift apart. */

export const CATEGORIES = {
  power_tools: "Power tools",
  hand_tools: "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  cleaning: "Cleaning",
  other: "Other",
} as const;

export const CONDITIONS = {
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
  well_used: "Well used",
} as const;

export type Category = keyof typeof CATEGORIES;
export type Condition = keyof typeof CONDITIONS;

export const LIMITS = {
  toolName: 80,
  toolDescription: 500,
} as const;
