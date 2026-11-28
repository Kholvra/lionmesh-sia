"use client";

/**
 * Provenance
 * Source project: Untitled UI React (https://github.com/untitleduico/react)
 *   component: components/base/textarea/textarea.tsx
 *   docs: https://untitledui.com/react/components/textareas
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Changes (rewire):
 *   - Replaced react-aria-components TextField/TextArea with a native textarea
 *     (not installed here); kept native id / aria-invalid / aria-describedby /
 *     required passthrough and added FieldContext integration so our FormField
 *     still owns id, name, required, error and help wiring.
 *   - Rewired all colors, spacing, radii, sizing and motion to our globals.css
 *     v2 tokens; flattened Untitled UI's inset ring into border + focus outline
 *     and dropped its shadow.
 *   - Dropped the base64 SVG resize handle (which hard-coded source colors)
 *     in favor of the native resize handle; no raw color values remain.
 *   - Replaced @untitledui/icons with lucide-react and the Tooltip with a
 *     native title-bearing help button; English names and comments.
 */

import {
  useContext,
  useId,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { CircleHelp } from "lucide-react";

import { FieldContext } from "@/components/ui/form-context";

export type TextAreaSize = "sm" | "md";

export interface TextAreaBaseProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> {
  /** Text scale and padding. @default "md" */
  size?: TextAreaSize;
  /** Overrides the invalid styling. */
  isInvalid?: boolean;
  /** Ref for the native textarea. */
  ref?: Ref<HTMLTextAreaElement>;
}

const SIZES: Record<
  TextAreaSize,
  { control: string; label: string }
> = {
  sm: {
    control:
      "min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    label: "text-[length:var(--font-size-label)]",
  },
  md: {
    control:
      "min-h-[calc(var(--control-height)*3)] p-[var(--space-3)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    label: "text-[length:var(--font-size-body-sm)]",
  },
};

const CONTROL_CLASS = [
  "w-full resize-y rounded-[var(--radius-md)]",
  "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)]",
  "text-[color:var(--text-primary)]",
  "placeholder:text-[color:var(--text-muted)]",
  "transition-[border-color,background-color] duration-[var(--motion-fast)] ease-out motion-reduce:duration-[var(--motion-none)]",
  "hover:border-[var(--ink-400)]",
  "focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[color:var(--text-muted)]",
  "aria-invalid:border-[var(--status-danger-text)]",
  "read-only:border-transparent read-only:bg-[var(--bg-subtle)]",
].join(" ");

function join(...classes: (string | undefined | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Bare control: no label/hint, all native textarea attributes passed through. */
export const TextAreaBase = ({
  ref,
  size = "md",
  isInvalid,
  "aria-invalid": ariaInvalid,
  className,
  ...props
}: TextAreaBaseProps) => {
  const invalid = isInvalid ?? (ariaInvalid === true || ariaInvalid === "true");
  const sizes = SIZES[size];

  return (
    <textarea
      {...props}
      ref={ref}
      aria-invalid={ariaInvalid ?? (invalid ? true : undefined)}
      className={join(CONTROL_CLASS, sizes.control, className)}
    />
  );
};

TextAreaBase.displayName = "TextAreaBase";

export interface TextAreaProps extends TextAreaBaseProps {
  /** Optional label; suppressed when rendered inside our FormField. */
  label?: string;
  /** Optional helper text; suppressed when rendered inside our FormField. */
  hint?: ReactNode;
  /** Help text exposed on hover/focus via a label-side help button. */
  tooltip?: string;
  /** Hides the required indicator next to a standalone label. */
  hideRequiredIndicator?: boolean;
  /** Class name for the native textarea. */
  textAreaClassName?: string;
}

/** Field-aware textarea with the Untitled UI label/hint/tooltip surface. */
export const TextArea = ({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  hideRequiredIndicator,
  hint,
  id,
  label,
  name,
  required,
  size = "md",
  textAreaClassName,
  tooltip,
  className,
  ...props
}: TextAreaProps) => {
  const field = useContext(FieldContext);
  const generatedId = useId().replace(/:/g, "");
  const controlId = field?.id ?? id ?? `textarea-${generatedId}`;
  const hintId = `${controlId}-hint`;
  const describedBy = [
    ariaDescribedBy,
    field?.error ? field.errorId : field?.helpText ? field.helpId : undefined,
    !field && hint ? hintId : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  const invalid = field?.error ? true : ariaInvalid;
  const isRequired = field ? field.required : required;
  const standalone = !field;
  const sizes = SIZES[size];

  return (
    <div className="flex w-full flex-col gap-[var(--space-2)]">
      {standalone && label ? (
        <label
          className={join(
            "flex items-center gap-[var(--space-1)] font-semibold leading-[var(--line-height-label)] text-[color:var(--text-primary)]",
            sizes.label,
          )}
          htmlFor={controlId}
        >
          {label}
          {isRequired && !hideRequiredIndicator ? (
            <span aria-hidden="true" className="text-[color:var(--status-danger-text)]">
              *
            </span>
          ) : null}
          {tooltip ? (
            <button
              aria-label={tooltip}
              className="cursor-pointer text-[color:var(--text-muted)] hover:text-[color:var(--text-secondary)] focus-visible:text-[color:var(--text-secondary)]"
              title={tooltip}
              type="button"
            >
              <CircleHelp aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
            </button>
          ) : null}
        </label>
      ) : null}

      <TextAreaBase
        {...props}
        aria-describedby={describedBy || undefined}
        aria-invalid={invalid}
        className={join(className, textAreaClassName)}
        id={controlId}
        name={field?.name ?? name}
        required={isRequired}
        size={size}
      />

      {standalone && hint ? (
        <span
          className="text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]"
          id={hintId}
        >
          {hint}
        </span>
      ) : null}
    </div>
  );
};

TextArea.displayName = "TextArea";
