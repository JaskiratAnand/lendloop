"use client";

import {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import { X } from "lucide-react";

/**
 * Shows what `toast.success(…)` announces. Placed once, in the app shell, and
 * on the wall's side, so it never covers the bench people are working on.
 */
export function Toaster() {
  return (
    <ToastRegion maxVisible={3} expanded align="start" className="max-lg:mb-24">
      {() => (
        <Toast className="flex-nowrap items-start border-0 bg-ink text-white shadow-raised transition-[opacity,translate] duration-200 select-none data-ending-style:opacity-0 data-starting-style:translate-y-3 data-starting-style:opacity-0">
          <div className="min-w-0 flex-1 wrap-anywhere">
            <ToastTitle />
            <ToastDescription className="mt-0.5 text-sm text-white/75" />
            <ToastAction className="mt-3 border-transparent bg-tool font-bold text-ink hover:bg-tool-light" />
          </div>
          <ToastClose
            aria-label="Dismiss"
            className="-m-2 grid size-8 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-white hover:bg-white/15 focus-visible:outline-tool"
          >
            <X size={16} aria-hidden />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}
