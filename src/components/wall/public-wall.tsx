"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import type { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/catalog";
import { usePreloadedQuery, type Preloaded } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ToolPicture } from "../tool-picture";
import { Button } from "../ui/button";
import { EmptyPlaces, FILL, Place, WALL_GRID } from "./place";

/** What visitors see: the headline, with the tools hanging around it. */
export function PublicWall({
  preloaded,
  children,
}: {
  preloaded: Preloaded<typeof api.tools.listPublic>;
  /** The headline. */
  children: React.ReactNode;
}) {
  const tools = usePreloadedQuery(preloaded);
  const { isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const router = useRouter();
  const signIn = () => openSignIn({ forceRedirectUrl: "/tools" });
  const isEmpty = tools.length === 0;

  return (
    <div className={`mt-2 sm:mt-8 ${WALL_GRID}`}>
      <div className="col-span-full row-span-2 flex flex-col justify-center lg:col-span-5">
        {children}
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
          {isSignedIn ? (
            <Button
              variant="primary"
              size="large"
              render={<Link href="/tools" />}
            >
              Go to the tools
            </Button>
          ) : (
            <Button variant="primary" size="large" onClick={signIn}>
              Sign in to lend or borrow
            </Button>
          )}
          <p id="public-tools" className="max-w-xs text-board-text">
            {/* Empty can mean that all tools are out, or that there are none. */}
            {isEmpty
              ? "Nothing is free to borrow today. Got a tool to share? Sign in and list it."
              : "All of these are ready to borrow today."}
          </p>
        </div>
      </div>
      <ul aria-labelledby="public-tools" className="contents">
        {isEmpty && <EmptyPlaces />}
        {/* The public query returns no IDs, so the position is the only key. */}
        {tools.map((tool, index) => (
          <Place
            key={index}
            tool={tool}
            note={CATEGORIES[tool.category]}
            onClick={() => (isSignedIn ? router.push("/tools") : signIn())}
          >
            {/* The idea in one gesture: a tool leaves, and comes back. */}
            <ToolPicture
              swings
              tool={tool}
              look="wall"
              className={`${FILL} ${index === 2 ? "animate-leave-once" : ""}`}
            />
          </Place>
        ))}
      </ul>
    </div>
  );
}
