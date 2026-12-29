import type { Category } from "@convex/lib/catalog";
import { expect, test } from "vitest";
import { kindOf } from "./tool-kind";

test.each<[string, Category, string]>([
  ["Cordless drill, 18V", "power_tools", "drill"],
  ["CHAINSAW", "garden", "saw"],
  ["Stepladder", "other", "ladder"],
  ["Tile cutter", "hand_tools", "tiles"],
  ["Hammer drill", "power_tools", "drill"],
])("%s (%s) is drawn as itself", (name, category, kind) => {
  expect(kindOf({ name, category })).toBe(kind);
});

test.each<[string, Category, string]>([
  ["Screwdriver set", "hand_tools", "hammer"],
  ["Drill bits", "hand_tools", "hammer"],
  ["Cement mixer", "other", "toolbox"],
  ["Hand saw", "hand_tools", "hammer"],
  ["Dishwasher", "kitchen", "pot"],
  ["Tentacle lamp", "other", "toolbox"],
  ["Betonmischer", "garden", "spade"],
])("%s (%s) is not mistaken for another tool", (name, category, kind) => {
  expect(kindOf({ name, category })).toBe(kind);
});
