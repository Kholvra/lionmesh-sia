"use client";

import { useActionState, useId } from "react";
import type { ReactNode } from "react";

import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  SubmitButton,
  type SubmitButtonSize,
  type SubmitButtonVariant,
} from "@/components/ui/submit-button";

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
  buttonVariant?: SubmitButtonVariant;
  buttonSize?: SubmitButtonSize;
  className?: string;
  /** Extra fields (for example an estimated amount), rendered after the reason. */
  children?: ReactNode;
};

const INITIAL_STATE: DocumentActionState = { status: "idle" };

export function DocumentActionForm({
  action,
  buttonSize = "lg",
  buttonVariant = "primary",
  children,
  className,
  documentId,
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
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
      <SubmitButton busy={pending} size={buttonSize} variant={buttonVariant}>
        {label}
      </SubmitButton>
    </form>
  );
}
