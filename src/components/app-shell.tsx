"use client";

import { SignOutButton } from "@clerk/nextjs";
import { api } from "@convex/_generated/api";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { getErrorMessage } from "@/lib/errors";
import { Notice } from "./notice";
import { Button } from "./ui/button";
import { Toaster } from "./ui/toaster";
import { LoadingWall } from "./wall/loading-wall";

type ProfileState = "syncing" | "ready" | { error: string };

/** Makes sure Convex knows this person before any page asks for their data. */
function useProfile(): ProfileState {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const syncProfile = useMutation(api.users.syncProfile);
  const [state, setState] = useState<ProfileState>("syncing");

  useEffect(() => {
    if (!isAuthenticated) return;
    syncProfile().then(
      () => setState("ready"),
      (error) => setState({ error: getErrorMessage(error) }),
    );
  }, [isAuthenticated, syncProfile]);

  if (!isLoading && !isAuthenticated) {
    return {
      error:
        "Your session could not be verified. Sign in again. If this keeps happening, check that Convex uses the same Clerk app.",
    };
  }
  return state;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const profile = useProfile();
  if (profile === "syncing") return <LoadingWall />;
  if (profile !== "ready") {
    return (
      <Notice
        title="We could not open your account"
        action={
          <SignOutButton>
            <Button variant="primary" size="normal">
              Sign out
            </Button>
          </SignOutButton>
        }
      >
        {profile.error}
      </Notice>
    );
  }
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
