"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-5xl px-5 py-24">
      <h1 className="text-3xl font-bold tracking-tight">
        This page could not be loaded
      </h1>
      <p className="mb-6 mt-2 max-w-prose text-muted">
        LendLoop may be unreachable for a moment. Your listings and requests are
        safe.
      </p>
      <Button variant="primary" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
