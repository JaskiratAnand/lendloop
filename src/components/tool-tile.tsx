import type { Category } from "@convex/lib/catalog";
import {
  BrushCleaning,
  CookingPot,
  Drill,
  Hammer,
  Shovel,
  Tent,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<Category, LucideIcon> = {
  power_tools: Drill,
  hand_tools: Hammer,
  garden: Shovel,
  kitchen: CookingPot,
  camping: Tent,
  cleaning: BrushCleaning,
  other: Wrench,
};

/** Painted when the tool is in, only an outline while it is out. */
export function ToolTile({
  category,
  isOut = false,
}: {
  category: Category;
  isOut?: boolean;
}) {
  const Icon = ICONS[category];
  return (
    <span
      aria-hidden
      className={`grid size-12 shrink-0 place-items-center rounded-md ${
        isOut
          ? "border-2 border-dashed border-line text-muted"
          : "bg-tape text-ink"
      }`}
    >
      <Icon size={24} strokeWidth={1.75} />
    </span>
  );
}
