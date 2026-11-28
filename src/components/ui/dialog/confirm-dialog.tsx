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
 */

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { XIcon } from "lucide-react";

import {
  cn,
  Dialog,
  DialogDescription,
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

const HEADER_CLASS = "flex items-start justify-between gap-[var(--space-4)]";

const TITLE_CLASS =
  "m-0 text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)]";

const DESCRIPTION_CLASS =
  "m-0 text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";

const FOOTER_CLASS = "flex items-center justify-between gap-[var(--space-3)]";

const CLOSE_CLASS = [
  "inline-grid h-[var(--icon-target-size)] w-[var(--icon-target-size)] flex-none place-items-center",
  "-m-[var(--space-2)] rounded-[var(--radius-md)] border-0 bg-transparent text-[color:var(--text-secondary)]",
  "cursor-pointer outline-none transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:not-disabled:bg-[var(--bg-subtle)] hover:not-disabled:text-[color:var(--text-primary)] disabled:opacity-70",
  "focus-visible:ring-2 focus-visible:ring-[color:var(--border-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-[color:var(--bg-surface)]",
].join(" ");

const BUTTON_BASE_CLASS = [
  "min-h-[var(--control-height)] px-[var(--space-4)]",
  "border-[length:var(--border-width-default)] border-solid rounded-[var(--radius-md)]",
  "cursor-pointer outline-none text-[length:var(--font-size-body)] font-semibold leading-[var(--line-height-body)]",
  "transition-colors duration-[var(--motion-fast)] ease-out disabled:cursor-not-allowed",
  "focus-visible:ring-2 focus-visible:ring-[color:var(--border-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-[color:var(--bg-surface)]",
].join(" ");

const PRIMARY_CLASS = [
  "border-transparent! bg-[var(--brand-500)] text-[color:var(--text-on-brand)]",
  "hover:not-disabled:bg-[var(--brand-700)] hover:not-disabled:text-[color:var(--text-on-brand-pressed)]",
].join(" ");

const SECONDARY_CLASS = [
  "border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)]",
  "hover:not-disabled:bg-[var(--bg-subtle)]",
].join(" ");

const DANGER_CLASS = [
  "border-[var(--status-danger-bg)] bg-[var(--bg-surface)] text-[color:var(--status-danger-text)]",
  "hover:not-disabled:bg-[var(--status-danger-bg)]",
].join(" ");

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
        showCloseButton={false}
      >
        <div className="grid gap-[var(--space-6)] p-[var(--space-6)]">
          <header className={HEADER_CLASS}>
            <DialogTitle className={TITLE_CLASS} id={titleId}>
              {title}
            </DialogTitle>
            <button
              aria-label="Tutup dialog"
              className={CLOSE_CLASS}
              disabled={isBusy}
              onClick={dismiss}
              type="button"
            >
              <XIcon
                aria-hidden="true"
                className="h-[var(--space-4)] w-[var(--space-4)]"
              />
            </button>
          </header>
          <DialogDescription className={DESCRIPTION_CLASS} id={descriptionId}>
            {description}
          </DialogDescription>
          <footer className={FOOTER_CLASS}>
            <button
              className={cn(BUTTON_BASE_CLASS, SECONDARY_CLASS)}
              disabled={isBusy}
              onClick={dismiss}
              ref={cancelRef}
              type="button"
            >
              {cancelLabel}
            </button>
            <button
              aria-busy={isBusy || undefined}
              className={cn(
                BUTTON_BASE_CLASS,
                destructive ? DANGER_CLASS : PRIMARY_CLASS,
                isBusy ? "cursor-wait" : "",
              )}
              data-busy={isBusy ? "true" : undefined}
              disabled={isBusy}
              onClick={confirm}
              type="button"
            >
              {confirmLabel}
            </button>
          </footer>
        </div>
      </DialogPopup>
    </Dialog>
  );
}
