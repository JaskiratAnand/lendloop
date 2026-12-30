"use client";

import {
  Dialog as BaseDialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { toast } from "@ui-sdk/react/toast";
import { X } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "./button";

/** On a phone, an earlier message would cover the dialog's fields. */
export function clearMessages(isOpen: boolean) {
  if (isOpen) toast.dismiss();
}

export const BACKDROP_CLASS =
  "transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0";

// A sheet on a phone is moved by ui-sdk, so only the centered dialog animates.
export const DIALOG_CLASS =
  "surface wrap-anywhere w-[min(28rem,calc(100%-2rem))] rounded-xl border-0 p-6 shadow-raised not-data-[presentation=sheet]:transition-[opacity,translate] not-data-[presentation=sheet]:duration-200 not-data-[presentation=sheet]:data-starting-style:translate-y-3 not-data-[presentation=sheet]:data-starting-style:opacity-0 not-data-[presentation=sheet]:data-ending-style:opacity-0 data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:pb-[max(1.5rem,env(safe-area-inset-bottom))]";

/** A task over the page: centered on a computer, a sheet on a phone. */
export function Dialog({
  trigger,
  triggerVariant,
  title,
  description,
  children,
}: {
  trigger: React.ReactNode;
  triggerVariant?: "primary" | "secondary" | "board";
  title: string;
  description?: string;
  /** Mounted only while the dialog is open, so its state starts fresh. */
  children: (close: () => void) => React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <BaseDialog
      open={isOpen}
      onOpenChange={(next) => {
        clearMessages(next);
        setIsOpen(next);
      }}
      presentation="auto"
    >
      <DialogTrigger className={buttonClass({ variant: triggerVariant })}>
        {trigger}
      </DialogTrigger>
      <DialogBackdrop className={BACKDROP_CLASS} />
      <DialogContent className={DIALOG_CLASS}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <DialogTitle className="text-xl font-extrabold wrap-break-word">
              {title}
            </DialogTitle>
            {description && (
              <DialogDescription className="mt-1 text-sm">
                {description}
              </DialogDescription>
            )}
          </div>
          <DialogClose
            aria-label="Close"
            className={`-mt-1.5 -mr-2 shrink-0 ${buttonClass({ variant: "quiet" })}`}
          >
            <X aria-hidden />
          </DialogClose>
        </div>
        {children(() => setIsOpen(false))}
      </DialogContent>
    </BaseDialog>
  );
}
