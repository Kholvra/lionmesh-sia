"use client";

/*
 * Provenance — Untitled UI React, native select
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/select-native.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - @untitledui/icons ChevronDown → lucide-react ChevronDown.
 *  - Upstream Label/HintText helpers → local token-styled label/span with
 *    useId-generated association, as in the upstream source.
 *  - Utility colours/spacing/radii/font sizes/shadows → --bg-surface,
 *    --text-*, --border-*, --space-*, --radius-lg, --font-size-* / --line-height-*,
 *    --shadow-sm, --motion-fast.
 *  - Preserved this repo's former native-select API: `options` also accepts
 *    plain strings, `placeholder` renders a disabled empty option, and
 *    FieldContext supplies id/name/required/error/help ids.
 *  - Upstream `in-data-input-wrapper` styles were dropped: no InputGroup
 *    component exists in this repo.
 */

import { useContext, useId } from "react";
import type { ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

import { FieldContext } from "@/components/ui/form-context";
import { cx, type SelectSize } from "./select-shared";

export type NativeSelectOption = string | { value: string; label: string; disabled?: boolean };

export interface NativeSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  /** Options to render; strings are used for both label and value. */
  options?: readonly NativeSelectOption[];
  /** Native <option> children, used instead of `options` when provided. */
  children?: ReactNode;
  /** Label rendered above and linked by htmlFor. */
  label?: string;
  /** Helper text rendered below and linked by aria-describedby. */
  hint?: string;
  /** Classes merged onto the <select> element. */
  selectClassName?: string;
  /** @default "md" */
  size?: SelectSize;
  invalid?: boolean;
  /** Error text; presence marks the control invalid. */
  error?: string;
  /** Disabled first option with an empty value. */
  placeholder?: string;
}

const sizes: Record<SelectSize, { root: string; icon: string }> = {
  sm: {
    root: "py-[var(--space-2)] pl-[var(--space-3)] pr-[var(--space-4)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    icon: "h-[var(--space-4)] w-[var(--space-4)] right-[var(--space-3)]",
  },
  md: {
    root: "py-[var(--space-2)] pl-[var(--space-3)] pr-[var(--space-4)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    icon: "h-[var(--space-4)] w-[var(--space-4)] right-[var(--space-3)]",
  },
  lg: {
    root: "py-[var(--space-3)] pl-[var(--space-3)] pr-[var(--space-5)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    icon: "h-[var(--space-5)] w-[var(--space-5)] right-[var(--space-3)]",
  },
};

export const NativeSelect = ({
  "aria-describedby": ariaDescribedBy,
  children,
  className,
  error,
  hint,
  invalid,
  label,
  options,
  placeholder,
  selectClassName,
  size = "md",
  ...props
}: NativeSelectProps) => {
  const field = useContext(FieldContext);
  const generatedId = useId().replace(/:/g, "");
  const selectId = props.id ?? field?.id ?? `select-native-${generatedId}`;
  const hintId = `select-native-hint-${generatedId}`;
  const errorMessage = error ?? field?.error;
  const isInvalid = Boolean(invalid || errorMessage);
  const describedBy = [
    ariaDescribedBy,
    errorMessage ? field?.errorId : field?.helpText ? field?.helpId : undefined,
    hint ? hintId : undefined,
  ].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx("w-full", className)}>
      {label ? (
        <label
          className="mb-[var(--space-2)] block text-[length:var(--font-size-label)] leading-[var(--line-height-label)] font-semibold text-[color:var(--text-primary)]"
          htmlFor={selectId}
        >
          {label}
        </label>
      ) : null}
      <div className="relative grid w-full items-center">
        <select
          {...props}
          aria-describedby={describedBy || undefined}
          aria-invalid={isInvalid || undefined}
          className={cx(
            "w-full appearance-none rounded-[var(--radius-lg)] bg-[var(--bg-surface)] font-medium text-[color:var(--text-primary)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] outline-hidden ring-inset transition-colors duration-[var(--motion-fast)] focus-visible:ring-[length:var(--focus-ring-width)] focus-visible:ring-[color:var(--border-focus)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--text-muted)] aria-invalid:ring-[color:var(--status-danger-text)]",
            sizes[size].root,
            selectClassName,
          )}
          id={selectId}
          name={field?.name ?? props.name}
          required={field ? field.required : props.required}
        >
          {children ?? (
            <>
              {placeholder ? <option disabled value="">{placeholder}</option> : null}
              {options?.map((option) => {
                const value = typeof option === "string" ? option : option.value;
                return (
                  <option
                    disabled={typeof option !== "string" ? option.disabled : undefined}
                    key={value}
                    value={value}
                  >
                    {typeof option === "string" ? option : option.label}
                  </option>
                );
              })}
            </>
          )}
        </select>
        <ChevronDown
          aria-hidden="true"
          className={cx("pointer-events-none absolute top-1/2 -translate-y-1/2 text-[color:var(--text-muted)]", sizes[size].icon)}
        />
      </div>
      {hint ? (
        <span className="mt-[var(--space-2)] block text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]" id={hintId}>
          {hint}
        </span>
      ) : null}
    </div>
  );
};
