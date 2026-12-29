import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Notice
      title="Nothing hangs here"
      action={
        <Button variant="primary" size="normal" render={<Link href="/" />}>
          Back to LendLoop
        </Button>
      }
    >
      This page does not exist. The link may be old, or the address has a typo.
    </Notice>
  );
}
