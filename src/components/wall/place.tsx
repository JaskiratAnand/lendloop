import type { Category } from "@convex/lib/catalog";
import { spanOf, ToolPicture } from "../tool-picture";
import { BareButton } from "../ui/button";

type Named = { name: string; category: Category };

/** The grid that tools hang in. Long ones take two places. */
export const WALL_GRID =
  "grid auto-rows-[10rem] grid-flow-dense grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] sm:gap-x-6";

/** Lays a picture over the painted shape. */
export const FILL = "absolute inset-0 size-full";

/** One place on the wall: a painted shape, the tool in front of it, its name. */
export function Place({
  tool,
  note,
  isOut = false,
  children,
  ...button
}: Omit<React.ComponentProps<typeof BareButton>, "className" | "children"> & {
  tool: Named;
  note: React.ReactNode;
  isOut?: boolean;
  /** The tool, unless it is somewhere else. */
  children?: React.ReactNode;
}) {
  return (
    <li className={spanOf(tool)}>
      <BareButton
        className="flex size-full cursor-pointer flex-col gap-2 rounded-lg text-center outline-offset-4"
        {...button}
      >
        <span className="relative min-h-0 w-full flex-1">
          <ToolPicture tool={tool} look="shape" className={FILL} />
          {children}
        </span>
        <span className="w-full leading-tight">
          <span className="line-clamp-2 text-[0.9375rem] font-bold text-balance break-words">
            {tool.name}
          </span>{" "}
          <span className={`text-sm ${isOut ? "" : "text-board-text"}`}>
            {note}
          </span>
        </span>
      </BareButton>
    </li>
  );
}

const EXAMPLES: Named[] = [
  { name: "Drill", category: "power_tools" },
  { name: "Ladder", category: "other" },
  { name: "Tent", category: "camping" },
  { name: "Toolbox", category: "other" },
  { name: "Saw", category: "power_tools" },
  { name: "Trimmer", category: "garden" },
  { name: "Pot", category: "kitchen" },
  { name: "Bucket", category: "cleaning" },
];

/** Painted shapes and no tools: still loading, or nothing there. */
export function EmptyPlaces() {
  return EXAMPLES.map((tool) => (
    <li key={tool.name} aria-hidden className={`relative ${spanOf(tool)}`}>
      <ToolPicture tool={tool} look="shape" className={`${FILL} pb-10`} />
    </li>
  ));
}
