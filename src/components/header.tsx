"use client";

import { UserButton } from "@clerk/nextjs";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Logo } from "./logo";
import { ToolFormDialog } from "./tool-form-dialog";
import { buttonClass } from "./ui/button";

export function Header({
  children,
}: {
  /** Comes before the menu of the signed-in person. */
  children?: React.ReactNode;
}) {
  const isAdmin = useQuery(api.users.me)?.role === "admin";
  return (
    <header className="flex h-16 items-center justify-between gap-3 lg:h-20">
      <Logo href="/tools" />
      <div className="flex items-center gap-2 sm:gap-3">
        {isAdmin && (
          <Link
            href="/admin"
            className={`max-sm:hidden ${buttonClass({ variant: "board" })} grid place-items-center border-transparent`}
          >
            Admin
          </Link>
        )}
        <ToolFormDialog
          tool={null}
          triggerVariant="board"
          trigger={
            <>
              <Plus aria-hidden />
              <span>List a tool</span>
            </>
          }
        />
        {children}
        <UserButton>
          {isAdmin && (
            <UserButton.MenuItems>
              <UserButton.Link
                label="Admin"
                href="/admin"
                labelIcon={<ShieldCheck size={16} aria-hidden />}
              />
            </UserButton.MenuItems>
          )}
        </UserButton>
      </div>
    </header>
  );
}
