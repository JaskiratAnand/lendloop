"use client";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <Notice
      title="This page could not be loaded"
      action={
        <Button variant="primary" size="normal" onClick={() => retry()}>
          Try again
        </Button>
      }
    >
      LendLoop may be unreachable for a moment. Your listings and requests are
      safe.
    </Notice>
  );
}
