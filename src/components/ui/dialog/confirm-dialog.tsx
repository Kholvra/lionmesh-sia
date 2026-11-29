"use client";

/**
 * Provenance: adapted from the app's own ConfirmDialog
 * (src/components/ui/confirm-dialog.tsx, local project code, no upstream
 * license) onto the adopted coss ui Dialog primitives in ./dialog.tsx.
 * Retrieved 2026-11-28.
 * Vanilla rule (2026-11-29): local component (no coss upstream) kept as-is;
 * the only recipe change is the focus ring — upstream coss Button glow recipe
 * (`focus-visible:ring-2 ring-offset-1` + `outline-none`) recolored to SIA v2
 * tokens. Kept: busy contract (aria-busy/data-busy, label stays, cursor-wait,
 * disabled, busy blocks dismissal) with `busy`/`pending` aliases, plus the
 * `destructive`, `onCancel` and label props used by existing call sites.
 * Footer-A (2026-11-29): render now composes adopted DialogHeader/Title/
 * Description/Footer + Button (default footer strip) instead of hand-rolled
 * markup; behavior and props unchanged.
 */

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

import { Button } from "../button/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "./dialog";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Legacy name for `busy`; `busy` wins when both are supplied. */
  pending?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onOpenChange: (open: boolean) => void;
};

const POPUP_CLASS =
  "w-[min(var(--dialog-confirm-width),calc(100vw_-_var(--space-8)))]!";

export function ConfirmDialog({
  cancelLabel = "Batal",
  confirmLabel = "Setuju",
  description,
  destructive = false,
  onCancel,
  onConfirm,
  onOpenChange,
  open,
  pending = false,
  busy,
  title,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const isBusy = busy ?? pending;

  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  function dismiss() {
    if (isBusy) return;
    onCancel?.();
    onOpenChange(false);
  }

  function confirm() {
    if (!open || isBusy) return;
    onConfirm();
    onOpenChange(false);
  }

  function handleOpenChange(nextOpen: boolean) {
    // Base UI drives Escape/backdrop dismissal through onOpenChange.
    if (isBusy && !nextOpen) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogPopup
        aria-busy={isBusy || undefined}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        className={POPUP_CLASS}
        data-busy={isBusy ? "true" : undefined}
      >
        <DialogHeader>
          <DialogTitle id={titleId}>{title}</DialogTitle>
          <DialogDescription id={descriptionId}>
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            disabled={isBusy}
            onClick={dismiss}
            ref={cancelRef}
            type="button"
            variant="outline"
          >
            {cancelLabel}
          </Button>
          <Button
            aria-busy={isBusy || undefined}
            busy={isBusy}
            data-busy={isBusy ? "true" : undefined}
            disabled={isBusy}
            onClick={confirm}
            type="button"
            variant={destructive ? "destructive" : "default"}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
