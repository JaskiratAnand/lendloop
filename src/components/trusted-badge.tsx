import { BadgeCheck } from "lucide-react";
import { Badge } from "./ui/badge";

export function TrustedBadge() {
  return (
    <Badge tone="ok">
      <BadgeCheck size={14} aria-hidden />
      Trusted Lender
    </Badge>
  );
}
