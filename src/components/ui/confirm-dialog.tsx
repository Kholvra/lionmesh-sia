"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode, RefObject } from "react";

import styles from "@/components/ui/confirm-dialog.module.css";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onOpenChange: (open: boolean) => void;
};

const DIALOG_CLASS = [
  "w-[min(var(--dialog-confirm-width),calc(100vw_-_var(--space-8)))]",
  "max-h-[calc(100vh_-_var(--space-16))] overflow-auto p-0",
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)]",
  "bg-[var(--bg-surface)] text-[color:var(--text-primary)] shadow-[var(--shadow-lg)]",
].join(" ");
const DIALOG_CONTENT_CLASS = "grid gap-[var(--space-6)] p-[var(--space-6)]";
const DIALOG_HEADER_CLASS = "flex items-start justify-between gap-[var(--space-4)]";
const DIALOG_TITLE_CLASS = "m-0 text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)]";
const DIALOG_DESCRIPTION_CLASS = "m-0 text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]";
const DIALOG_CLOSE_CLASS = [
  "inline-grid h-[var(--icon-target-size)] w-[var(--icon-target-size)] flex-none place-items-center",
  "-m-[var(--space-2)] rounded-[var(--radius-md)] border-0 bg-transparent text-[length:var(--font-size-section)] text-[color:var(--text-secondary)]",
  "cursor-pointer transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:not-disabled:bg-[var(--bg-subtle)] hover:not-disabled:text-[color:var(--text-primary)] disabled:opacity-70",
].join(" ");
const DIALOG_FOOTER_CLASS = "flex items-center justify-between gap-[var(--space-3)]";
const PRIMARY_BUTTON_CLASS = "border-[length:var(--border-width-default)] border-solid border-transparent! bg-[var(--brand-500)] text-[color:var(--text-on-brand)] hover:not-disabled:bg-[var(--brand-600)] hover:not-disabled:text-[color:var(--text-on-brand-pressed)]";
const SECONDARY_BUTTON_CLASS = "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--bg-subtle)]";
const DANGER_BUTTON_CLASS = "border-[length:var(--border-width-default)] border-solid border-[var(--status-danger-bg)] bg-[var(--bg-surface)] text-[color:var(--status-danger-text)] hover:not-disabled:bg-[var(--status-danger-bg)]";

function useModalDialog(
  open: boolean,
  cancelRef: RefObject<HTMLButtonElement | null>,
) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [cancelRef, open]);

  return dialogRef;
}

function DialogHeader({
  onDismiss,
  pending,
  title,
  titleId,
}: {
  onDismiss: () => void;
  pending: boolean;
  title: string;
  titleId: string;
}) {
  return (
    <header className={DIALOG_HEADER_CLASS}>
      <h2 className={DIALOG_TITLE_CLASS} id={titleId}>
        {title}
      </h2>
      <button
        aria-label="Tutup dialog"
        className={`${DIALOG_CLOSE_CLASS} ${styles.dialogClose}`}
        disabled={pending}
        onClick={onDismiss}
        type="button"
      >
        ×
      </button>
    </header>
  );
}

function ConfirmButton({
  confirmLabel,
  destructive,
  onConfirm,
  onOpenChange,
  open,
  pending,
}: {
  confirmLabel: string;
  destructive: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}) {
  function confirm() {
    if (!open || pending) return;
    onConfirm();
    onOpenChange(false);
  }

  return (
    <button
      aria-busy={pending || undefined}
      className={`${styles.dialogButton} ${pending ? styles.dialogButtonBusy : ""} ${
        destructive ? DANGER_BUTTON_CLASS : PRIMARY_BUTTON_CLASS
      }`}
      data-busy={pending ? "true" : undefined}
      disabled={pending}
      onClick={confirm}
      type="button"
    >
      {confirmLabel}
    </button>
  );
}

function DialogActions({
  cancelLabel,
  cancelRef,
  confirmLabel,
  destructive,
  onConfirm,
  onDismiss,
  onOpenChange,
  open,
  pending,
}: {
  cancelLabel: string;
  cancelRef: RefObject<HTMLButtonElement | null>;
  confirmLabel: string;
  destructive: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}) {
  return (
    <footer className={DIALOG_FOOTER_CLASS}>
      <button
        ref={cancelRef}
        className={`${styles.dialogButton} ${SECONDARY_BUTTON_CLASS}`}
        disabled={pending}
        onClick={onDismiss}
        type="button"
      >
        {cancelLabel}
      </button>
      <ConfirmButton
        confirmLabel={confirmLabel}
        destructive={destructive}
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={open}
        pending={pending}
      />
    </footer>
  );
}

function DialogContent({
  cancelLabel,
  cancelRef,
  confirmLabel,
  description,
  descriptionId,
  destructive,
  dismiss,
  onConfirm,
  onOpenChange,
  open,
  pending,
  title,
  titleId,
}: {
  cancelLabel: string;
  cancelRef: RefObject<HTMLButtonElement | null>;
  confirmLabel: string;
  description: ReactNode;
  descriptionId: string;
  destructive: boolean;
  dismiss: () => void;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
  title: string;
  titleId: string;
}) {
  return (
    <div className={DIALOG_CONTENT_CLASS}>
      <DialogHeader
        onDismiss={dismiss}
        pending={pending}
        title={title}
        titleId={titleId}
      />
      <div className={DIALOG_DESCRIPTION_CLASS} id={descriptionId}>
        {description}
      </div>
      <DialogActions
        cancelLabel={cancelLabel}
        cancelRef={cancelRef}
        confirmLabel={confirmLabel}
        destructive={destructive}
        onConfirm={onConfirm}
        onDismiss={dismiss}
        onOpenChange={onOpenChange}
        open={open}
        pending={pending}
      />
    </div>
  );
}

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
  title,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalDialog(open, cancelRef);
  const titleId = useId();
  const descriptionId = useId();

  function dismiss() {
    if (pending) return;
    onCancel?.();
    onOpenChange(false);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-modal="true"
      className={`${DIALOG_CLASS} ${styles.dialog}`}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClose={() => {
        if (open) dismiss();
      }}
    >
      <DialogContent
        cancelLabel={cancelLabel}
        cancelRef={cancelRef}
        confirmLabel={confirmLabel}
        description={description}
        descriptionId={descriptionId}
        destructive={destructive}
        dismiss={dismiss}
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={open}
        pending={pending}
        title={title}
        titleId={titleId}
      />
    </dialog>
  );
}
