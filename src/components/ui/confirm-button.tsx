"use client";

import { useState } from "react";
import { Button } from "./button";

/** Asks once more in place, for actions that cannot be undone. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <Button
        variant="quiet"
        disabled={disabled}
        onClick={() => setIsAsking(true)}
      >
        {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex gap-1">
      <Button
        // The button that had focus is gone, so keyboard users continue here.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        variant="danger"
        disabled={disabled}
        onClick={() => {
          setIsAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="quiet" onClick={() => setIsAsking(false)}>
        Keep
      </Button>
    </span>
  );
}
