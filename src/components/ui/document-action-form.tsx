"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { toast } from "sonner";
import type { ReactNode } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

type ActionButtonSize = "sm" | "md" | "lg";
type ActionButtonVariant = "primary" | "secondary" | "danger";

const ACTION_SIZE: Record<ActionButtonSize, ButtonSize> = {
  md: "default",
  sm: "sm",
  lg: "lg",
};
const ACTION_VARIANT: Record<ActionButtonVariant, ButtonVariant> = {
  primary: "default",
  secondary: "outline",
  danger: "destructive",
};

/** Shape shared by the document server actions (status + optional message). */
export type DocumentActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export type DocumentActionVariant = "plain" | "reason-required";

export type DocumentActionFormProps = {
  action: (
    prevState: DocumentActionState,
    formData: FormData,
  ) => Promise<DocumentActionState>;
  /** Sent as the hidden `id` field the server reads. */
  documentId: string;
  /** Sent as the hidden `versi` field used for optimistic concurrency. */
  version: number;
  label: string;
  /**
   * `reason-required` renders a mandatory `alasan` field: the server actions
   * for returns, rejections and cancellations reject an empty reason.
   */
  variant: DocumentActionVariant;
  reasonLabel?: string;
  reasonHelpText?: string;
  reasonPlaceholder?: string;
  buttonVariant?: ActionButtonVariant;
  buttonSize?: ActionButtonSize;
  className?: string;
  /** Extra fields (for example an estimated amount), rendered after the reason. */
  children?: ReactNode;
  /**
   * Where the action result goes. "inline" keeps a notice in the form;
   * "toast" raises one Sonner toast and leaves the form clean.
   */
  feedback?: "inline" | "toast";
};

const INITIAL_STATE: DocumentActionState = { status: "idle" };

export function DocumentActionForm({
  action,
  buttonSize = "lg",
  buttonVariant = "primary",
  children,
  className,
  documentId,
  feedback = "inline",
  label,
  reasonHelpText = "Alasan akan tercatat pada riwayat dokumen.",
  reasonLabel = "Alasan",
  reasonPlaceholder,
  variant,
  version,
}: DocumentActionFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const reasonFieldId = `alasan-${useId().replace(/:/g, "")}`;
  const needsReason = variant === "reason-required";
  const emittedState = useRef<DocumentActionState | null>(null);

  useEffect(() => {
    if (feedback !== "toast" || state.status === "idle" || !state.message) return;
    // `useActionState` returns a fresh object per result; compare identity so a
    // re-render does not repeat the toast for the same action outcome.
    if (emittedState.current === state) return;
    emittedState.current = state;
    if (state.status === "success") toast.success(state.message);
    else toast.error(state.message);
  }, [feedback, state]);

  return (
    <form
      action={formAction}
      className={className ?? "grid gap-[var(--space-4)]"}
    >
      <input name="id" type="hidden" value={documentId} />
      <input name="versi" type="hidden" value={version} />
      {needsReason ? (
        <FormField
          helpText={reasonHelpText}
          id={reasonFieldId}
          label={reasonLabel}
          name="alasan"
          required
        >
          <Input placeholder={reasonPlaceholder} />
        </FormField>
      ) : null}
      {children}
      {feedback === "inline" ? (
        <ActionStateNotice
          judulGagal=""
          judulSukses=""
          state={state}
          variant="inline"
        />
      ) : null}
      <Button
        busy={pending}
        size={ACTION_SIZE[buttonSize]}
        type="submit"
        variant={ACTION_VARIANT[buttonVariant]}
      >
        {label}
      </Button>
    </form>
  );
}
