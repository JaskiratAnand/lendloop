"use client";

import { SignOutButton, UserButton } from "@clerk/nextjs";
import { api } from "@convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getErrorMessage } from "@/lib/errors";
import { Logo } from "./logo";
import { Button } from "./ui/button";
import { EmptyState, ListSkeleton } from "./ui/feedback";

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
  const isReady = profile === "ready";

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20">
      <header className="mb-10 flex flex-wrap items-center gap-x-8 border-b border-line">
        <div className="flex h-16 items-center">
          <Logo href="/tools" />
        </div>
        <div className="order-3 -mx-5 w-screen overflow-x-auto px-5 md:order-2 md:mx-0 md:w-auto md:px-0">
          {isReady && <Navigation />}
        </div>
        <div className="order-2 ml-auto flex h-16 items-center md:order-3">
          <UserButton />
        </div>
      </header>
      <main>
        {isReady ? (
          children
        ) : profile === "syncing" ? (
          <ListSkeleton />
        ) : (
          <EmptyState title="We could not open your account">
            <p className="mb-4">{profile.error}</p>
            <SignOutButton>
              <Button>Sign out</Button>
            </SignOutButton>
          </EmptyState>
        )}
      </main>
    </div>
  );
}

function Navigation() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const pendingCount = useQuery(api.loans.countPendingIncoming);

  const links = [
    { href: "/tools", label: "Tools" },
    { href: "/listings", label: "My listings" },
    { href: "/requests", label: "My requests" },
    { href: "/incoming", label: "Incoming requests", count: pendingCount },
    ...(me?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <nav aria-label="Main" className="flex gap-6">
      {links.map(({ href, label, count }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="-mb-px flex h-12 items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent text-sm font-medium text-muted hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink md:h-16"
        >
          {label}
          {!!count && (
            <span className="grid min-w-5 place-items-center rounded-full bg-tape px-1.5 text-xs font-bold leading-5 text-ink">
              {count}
              <span className="sr-only"> waiting for your answer</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
