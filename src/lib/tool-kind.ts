import type { Category } from "@convex/lib/catalog";
import type { Kind } from "@/components/tool-drawings";

type Named = { name: string; category: Category };

/**
 * Names decide first, because "Pressure washer" says more than "Cleaning". Some
 * words only count in certain categories: a cement mixer is no kitchen mixer.
 */
const WORDS: [word: RegExp, kind: Kind, onlyIn?: Category[]][] = [
  [/\bdrill\b(?! bits?)|\bimpact driver\b/, "drill"],
  [/\btile (cutter|saw)\b/, "tiles"],
  [/saws?\b/, "saw", ["power_tools", "garden"]],
  [/\bpressure washer\b|\bwasher\b/, "washer", ["cleaning", "garden"]],
  [/\btents?\b/, "tent"],
  [/\bmixer\b/, "mixer", ["kitchen"]],
  [/\btrimmer\b|\bhedge cutter\b/, "trimmer", ["garden", "power_tools"]],
  [/\bsockets?\b|\bwrench|\bspanner|\bratchet/, "sockets"],
  [/ladders?\b/, "ladder"],
  [/\bpump\b/, "pump", ["camping", "other", "hand_tools"]],
  [/\bcarpet\b|\bvacuum\b/, "carpet", ["cleaning"]],
  [/barrow\b|\bgarden cart\b/, "barrow"],
  [/\bpasta\b/, "pasta", ["kitchen"]],
  [/\bstove\b|\bgrill\b/, "stove", ["camping", "kitchen"]],
  [/\bspade|\bshovel|\brake\b/, "spade"],
  [/\bbucket\b|\bmop\b/, "bucket"],
  [/\bhammer\b|\bmallet\b/, "hammer"],
  [/\btool ?(box|kit|set)\b/, "toolbox"],
];

const BY_CATEGORY: Record<Category, Kind> = {
  power_tools: "drill",
  hand_tools: "hammer",
  garden: "spade",
  kitchen: "pot",
  camping: "tent",
  cleaning: "bucket",
  other: "toolbox",
};

/** Picks the drawing for whatever people list. */
export function kindOf({ name, category }: Named): Kind {
  const words = name.toLowerCase();
  const match = WORDS.find(
    ([word, , onlyIn]) =>
      word.test(words) && (!onlyIn || onlyIn.includes(category)),
  );
  return match ? match[1] : BY_CATEGORY[category];
}
