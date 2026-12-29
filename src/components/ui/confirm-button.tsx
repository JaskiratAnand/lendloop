"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "@/lib/errors";
import { buttonClass } from "./button";
import { BACKDROP_CLASS, clearMessages, DIALOG_CLASS } from "./dialog";
import { ErrorMessage } from "./feedback";

/** Asks first and says what will happen. Stays open if the action fails. */
export function ConfirmButton({
  children,
  variant = "quiet",
  title,
  description,
  confirmLabel,
  confirmVariant = "danger",
  onConfirm,
  focusAfter,
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "quiet";
  title: string;
  /** What happens to whom, in one or two sentences. */
  description: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "danger";
  onConfirm: () => Promise<unknown>;
  /** ID of what gets the focus if confirming makes this button disappear. */
  focusAfter: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const isConfirmed = useRef(false);

  useEffect(
    () => () => {
      if (isConfirmed.current) {
        document.getElementById(focusAfter)?.focus({ preventScroll: true });
      }
    },
    [focusAfter],
  );

  async function confirm() {
    setError(null);
    // Set first, because the button can be gone before the answer is here.
    isConfirmed.current = true;
    try {
      await onConfirm();
    } catch (cause) {
      isConfirmed.current = false;
      setError(getErrorMessage(cause));
      throw cause;
    }
  }

  return (
    <AlertDialog
      onOpenChange={(isOpen) => {
        clearMessages(isOpen);
        setError(null);
      }}
    >
      <AlertDialogTrigger className={buttonClass({ variant })}>
        {children}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className={BACKDROP_CLASS} />
      <AlertDialogContent className={DIALOG_CLASS}>
        <AlertDialogTitle className="text-xl font-extrabold">
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-base">
          {description}
        </AlertDialogDescription>
        <ErrorMessage message={error} />
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <AlertDialogClose className={buttonClass()}>Go back</AlertDialogClose>
          <AlertDialogClose
            value="confirm"
            action={confirm}
            data-agent-confirm={description}
            className={buttonClass({ variant: confirmVariant })}
          >
            {confirmLabel}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
