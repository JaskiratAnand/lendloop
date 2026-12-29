import { BadgeCheck } from "lucide-react";

export function TrustedBadge() {
  return (
    <span className="inline-flex items-center gap-1 font-bold whitespace-nowrap text-ink">
      <BadgeCheck size={18} aria-hidden className="fill-tool" />
      Trusted Lender
    </span>
  );
}
