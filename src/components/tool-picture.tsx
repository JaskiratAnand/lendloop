import type { Category } from "@convex/lib/catalog";
import { ViewTransition } from "react";
import { kindOf } from "@/lib/tool-kind";
import { DRAWINGS } from "./tool-drawings";

type Named = { name: string; category: Category };

const LOOKS = {
  wall: "text-tool [--cut:#123d31] [--part:#f3f6ef]",
  bench: "text-board [--cut:#fff] [--part:#8fa89b]",
  alert: "text-white [--cut:var(--color-danger)] [--part:#f0b4ae]",
  /** Only the painted shape, for a tool that is not there. */
  shape: "text-board-paint [--cut:transparent] [--part:currentColor]",
};

/** Decorative: the name is always written next to it. `className` sets the size. */
export function ToolPicture({
  tool,
  look,
  className = "",
  swings = false,
  glideName,
}: {
  tool: Named;
  look: keyof typeof LOOKS;
  className?: string;
  /** Moves a little while the button around it is pointed at. */
  swings?: boolean;
  /** Two pictures with the same name glide from one place to the other. */
  glideName?: string;
}) {
  const { size, art } = DRAWINGS[kindOf(tool)];
  const [width, height] = size;
  // As tight as the drawing, or it would look doubled while it glides between
  // places of a different shape.
  const drawing = (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      style={{ "--ratio": width / height } as React.CSSProperties}
      className={`w-[min(100cqw,calc(100cqh*var(--ratio)))] ${LOOKS[look]} ${swings ? "swings" : ""}`}
    >
      {art}
    </svg>
  );
  return (
    <span
      className={`grid [container-type:size] place-items-center ${className}`}
    >
      {glideName ? (
        <ViewTransition name={glideName} share="tool" default="none">
          {drawing}
        </ViewTransition>
      ) : (
        drawing
      )}
    </span>
  );
}

/** How much room a tool takes on the wall. */
export function spanOf(tool: Named): string {
  const [width, height] = DRAWINGS[kindOf(tool)].size;
  if (width / height > 1.4) return "col-span-2";
  return height / width > 1.3 ? "row-span-2" : "";
}
