"use client";

import { useContext, useId } from "react";
import type { ReactNode } from "react";

import { FieldContext, FormContext } from "@/components/ui/form-context";

export type FormFieldProps = {
  label: string;
  name?: string;
  id?: string;
  required?: boolean;
  helpText?: string;
  error?: string;
  children: ReactNode;
};

const FIELD_CLASS = "grid gap-[var(--space-2)]";
const FIELD_LABEL_CLASS = "text-[color:var(--text-primary)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]";
const REQUIRED_MARK_CLASS = "ms-[var(--space-1)] text-[color:var(--status-danger-text)]";
const FIELD_HELP_CLASS = "text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";
const FIELD_ERROR_CLASS = "flex items-center gap-[var(--space-2)] text-[color:var(--status-danger-text)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]";
const ERROR_ICON_CLASS = "inline-grid h-[var(--space-4)] w-[var(--space-4)] flex-none place-items-center rounded-[var(--radius-full)] border-[length:var(--border-width-default)] border-solid border-current text-[length:var(--font-size-caption)] font-bold leading-[var(--line-height-label)]";

export function FormField({
  children,
  error,
  helpText,
  id,
  label,
  name,
  required = false,
}: FormFieldProps) {
  const generatedId = useId().replace(/:/g, "");
  const fieldId = id ?? name ?? `field-${generatedId}`;
  const fieldName = name ?? fieldId;
  const form = useContext(FormContext);
  const message = error ?? form?.errors[fieldName];
  const errorId = `${fieldId}-error`;
  const helpId = `${fieldId}-help`;

  return (
    <div className={FIELD_CLASS} data-form-field="">
      <FieldContext.Provider
        value={{
          id: fieldId,
          name: fieldName,
          required,
          error: message,
          errorId,
          helpText,
          helpId,
        }}
      >
        <label className={FIELD_LABEL_CLASS} htmlFor={fieldId}>
          {label}
          {required ? (
            <span aria-hidden="true" className={REQUIRED_MARK_CLASS}>
              *
            </span>
          ) : null}
        </label>
        {children}
        {message ? (
          <span className={FIELD_ERROR_CLASS} id={errorId} role="alert">
            <span aria-hidden="true" className={ERROR_ICON_CLASS}>
              !
            </span>
            {message}
          </span>
        ) : helpText ? (
          <span className={FIELD_HELP_CLASS} id={helpId}>
            {helpText}
          </span>
        ) : null}
      </FieldContext.Provider>
    </div>
  );
}
