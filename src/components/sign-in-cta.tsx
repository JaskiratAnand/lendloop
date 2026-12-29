"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Button, buttonClass } from "./ui/button";

const LARGE = "min-h-12 px-6 text-base";

export function SignInCta() {
  const { isSignedIn } = useAuth();

  if (isSignedIn) {
    return (
      <Link href="/tools" className={`${buttonClass("primary")} ${LARGE}`}>
        Go to the tools
      </Link>
    );
  }
  return (
    <SignInButton mode="modal" forceRedirectUrl="/tools">
      <Button variant="primary" className={LARGE}>
        Sign in to lend or borrow
      </Button>
    </SignInButton>
  );
}
