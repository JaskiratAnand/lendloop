"use client";

import Link from "next/link";
import { useBoardHref } from "@/lib/use-board-url";

/** Changes what lies on the bench. The wall stays where it is. */
export function BoardLink({
  path,
  bench,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & {
  path: "/tools" | "/listings" | "/requests" | "/incoming";
  /** Opens the bench on small screens, where it covers the wall. */
  bench?: "open";
}) {
  return <Link href={useBoardHref(path, bench)} scroll={false} {...props} />;
}
