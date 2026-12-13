"use client";

/**
 * Provenance
 * Source project: Untitled UI React (https://github.com/untitleduico/react)
 *   component: components/base/input/input.tsx
 *   (label/hint surface mirrors components/base/input/label.tsx and hint-text.tsx)
 *   docs: https://untitledui.com/react/components/inputs
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28; vanilla-ized: 2026-11-29
 * Rewire (vanilla rule): upstream structure/behavior/props/spacing-px/radius/
 *   shadow/motion stay verbatim; ONLY color values map to SIA v2 tokens:
 *   bg-primary → --bg-surface, ring-primary → --border-input, ring-brand →
 *   --border-focus-dark, ring-error_subtle → --status-danger-text (visible error outline), ring-error →
 *   --status-danger-text, text-primary → --text-primary, placeholder →
 *   --text-muted, text-fg-quaternary → --text-muted,
 *   text-fg-quaternary_hover → --text-primary, text-fg-error-secondary →
 *   --status-danger-text, text-secondary → --text-secondary,
 *   text-tertiary → --text-secondary, text-brand-tertiary → --brand-700,
 *   text-error-primary → --status-danger-text, ring-secondary →
 *   --border-subtle, to-bg-primary → --bg-surface, shadow-xs → --shadow-sm.
 *   Duration-100ms / ease-linear are upstream literals (not remapped).
 * - react-aria-components TextField/Group/Input → native elements (not installed
 *   here); native validation (required, aria-invalid, aria-describedby) and
 *   FieldContext id/name/required/error/help plumbing are kept and invisible.
 * - @untitledui/icons → lucide-react (HelpCircle → CircleHelp, InfoCircle →
 *   Info, Eye/EyeOff unchanged); Tooltip → title-bearing native help button.
 * - Backward-compatible aliases retained for existing call sites: native
 *   disabled/readOnly plus isDisabled/isRequired, prefix/leadingAdornment/
 *   trailingAdornment, tooltipClassName, and the current InputSize API.
 */

import {
  useContext,
  useId,
  useState,
  type ComponentType,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { CircleHelp, Eye, EyeOff, Info } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import { FieldContext } from "@/components/ui/form-context";

export type InputSize = "sm" | "md" | "lg";
/** Any lucide-style icon (accepts className) can be used as the leading icon. */
export type AdornmentIcon = ComponentType<{ "aria-hidden"?: boolean; className?: string }>;

export interface InputBaseProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> {
  /** Control height/text scale. @default "md" */
  size?: InputSize;
  /** Leading icon component (lucide-style). */
  icon?: AdornmentIcon;
  /** Visual prefix rendered inside the same box as the input (compat alias). */
  prefix?: ReactNode;
  /** Leading addon rendered with visual separation from the input (compat alias). */
  leadingAdornment?: ReactNode;
  /** Trailing addon rendered with visual separation from the input (compat alias). */
  trailingAdornment?: ReactNode;
  /** Keyboard shortcut badge (true renders the default command badge). */
  shortcut?: string | boolean;
  /** Help text exposed on hover/focus via a trailing help button. */
  tooltip?: string;
  /** Overrides the invalid styling of the wrapper. */
  isInvalid?: boolean;
  /** Upstream alias for the native disabled attribute. */
  isDisabled?: boolean;
  /** Upstream alias for the native required attribute. */
  isRequired?: boolean;
  /** Class name for the wrapper element. */
  wrapperClassName?: string;
  /** Class name for the native input. */
  inputClassName?: string;
  /** Extra class name for the leading icon. */
  iconClassName?: string;
  /** Class name for the help button / invalid icon. */
  tooltipClassName?: string;
  /** Ref for the wrapper element. */
  groupRef?: Ref<HTMLDivElement>;
  /** Ref for the native input. */
  ref?: Ref<HTMLInputElement>;
}

type SizeClasses = {
  root: string;
  leadingPad: string;
  trailingPad: string;
  iconLeading: string;
  iconTrailing: string;
  /** Right inset for a trailing adornment, matching the field's horizontal padding. */
  adornmentPad: string;
  shortcut: string;
};

// Upstream spacing/text literals: px-3 py-2 text-sm / md / lg from
// components/base/input/input.tsx (4px spacing scale, text-sm 14/20, text-md 16/24).
const SIZES: Record<InputSize, SizeClasses> = {
  sm: {
    root: "px-[12px] py-[8px] text-[length:14px] leading-[20px]",
    leadingPad: "pl-[36px]",
    trailingPad: "pr-[36px]",
    iconLeading: "left-[12px] size-[16px] stroke-[2.25px]",
    iconTrailing: "right-[12px]",
    adornmentPad: "pr-[12px]",
    shortcut: "pr-[6px]",
  },
  md: {
    root: "px-[12px] py-[6px] text-[length:16px] leading-[24px]",
    leadingPad: "pl-[40px]",
    trailingPad: "pr-[36px]",
    iconLeading: "left-[12px] size-[20px]",
    iconTrailing: "right-[12px]",
    adornmentPad: "pr-[12px]",
    shortcut: "pr-[8px]",
  },
  lg: {
    root: "px-[14px] py-[10px] text-[length:16px] leading-[24px]",
    leadingPad: "pl-[42px]",
    trailingPad: "pr-[38px]",
    iconLeading: "left-[14px] size-[20px]",
    iconTrailing: "right-[14px]",
    adornmentPad: "pr-[14px]",
    shortcut: "pr-[10px]",
  },
};

const WRAPPER_CLASS = [
  "group/input relative flex w-full flex-row place-content-center place-items-center",
  "rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]",
  "ring-[length:var(--border-width-default)] ring-inset",
  "transition-shadow duration-150 ease-out",
].join(" ");

const INPUT_CLASS = [
  "m-0 w-full bg-transparent text-[color:var(--text-primary)] ring-0 outline-hidden",
  "placeholder:text-[color:var(--text-muted)]",
  "autofill:rounded-[var(--radius-lg)] autofill:text-[color:var(--text-primary)]",
  "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
  "disabled:cursor-not-allowed",
].join(" ");

function join(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

/** Bare control: no label/hint, all native input attributes passed through. */
export const InputBase = ({
  ref,
  groupRef,
  size = "md",
  icon: Icon,
  prefix,
  leadingAdornment,
  trailingAdornment,
  shortcut,
  tooltip,
  tooltipClassName,
  isInvalid,
  isDisabled,
  isRequired,
  disabled,
  required,
  placeholder,
  "aria-invalid": ariaInvalid,
  className,
  wrapperClassName,
  inputClassName,
  iconClassName,
  type = "text",
  ...props
}: InputBaseProps) => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isDisabledControl = disabled || isDisabled;
  const invalid = isInvalid ?? (ariaInvalid === true || ariaInvalid === "true");
  const hasTrailingIcon = Boolean(tooltip || invalid);
  const hasLeadingIcon = Boolean(Icon);
  const sizes = SIZES[size];

  return (
    <div
      ref={groupRef}
      data-disabled={isDisabledControl || undefined}
      data-invalid={invalid || undefined}
      className={join(
        WRAPPER_CLASS,
        invalid
          ? "ring-[color:var(--status-danger-text)]"
          : "ring-[color:var(--border-subtle)]",
        !isDisabledControl && !invalid && "hover:ring-[color:var(--ink-200)]",
        !isDisabledControl &&
          (invalid
            ? "focus-within:ring-transparent focus-within:shadow-[0_0_0_2px_var(--status-danger-text),0_4px_14px_-1px_color-mix(in_srgb,var(--status-danger-text)_45%,transparent)]"
            : "focus-within:ring-transparent focus-within:shadow-[0_0_0_2px_var(--brand-500),0_4px_14px_-1px_color-mix(in_srgb,var(--brand-500)_55%,transparent)]"),
        isDisabledControl && "cursor-not-allowed opacity-50",
        wrapperClassName,
      )}
    >
      {Icon ? (
        <Icon
          className={join(
            "pointer-events-none absolute text-[color:var(--text-muted)]",
            sizes.iconLeading,
            iconClassName,
          )}
        />
      ) : null}

      {prefix ? (
        <span className="pointer-events-none flex-none text-[color:var(--text-muted)]">
          {prefix}
        </span>
      ) : null}

      {leadingAdornment ? (
        <span className="flex-none text-[color:var(--text-muted)]">
          {leadingAdornment}
        </span>
      ) : null}

      <input
        {...props}
        ref={ref}
        aria-invalid={ariaInvalid ?? (invalid ? true : undefined)}
        placeholder={placeholder}
        required={isRequired ?? required}
        type={type === "password" && isPasswordVisible ? "text" : type}
        disabled={isDisabledControl}
        className={join(
          INPUT_CLASS,
          sizes.root,
          hasLeadingIcon && sizes.leadingPad,
          hasTrailingIcon && sizes.trailingPad,
          shortcut && sizes.shortcut,
          inputClassName,
          className,
        )}
      />

      {trailingAdornment ? (
        <span
          className={join(
            "flex-none text-[color:var(--text-muted)]",
            // Keep the icon clear of the adornment instead of overlapping it.
            hasTrailingIcon ? sizes.trailingPad : sizes.adornmentPad,
          )}
        >
          {trailingAdornment}
        </span>
      ) : null}

      {tooltip && type !== "password" ? (
        <button
          aria-label={tooltip}
          className={join(
            "absolute cursor-pointer text-[color:var(--text-muted)]",
            "transition duration-[100ms] ease-linear",
            "hover:text-[color:var(--text-primary)] focus:text-[color:var(--text-primary)] focus:outline-hidden",
            "group-data-[invalid]/input:hidden",
            sizes.iconTrailing,
            tooltipClassName,
          )}
          disabled={isDisabledControl}
          title={tooltip}
          type="button"
        >
          <CircleHelp aria-hidden="true" className="size-[16px] stroke-[2.25px]" />
        </button>
      ) : null}

      {type !== "password" ? (
        <Info
          aria-hidden="true"
          className={join(
            "pointer-events-none absolute hidden size-[16px] stroke-[2.25px]",
            "text-[color:var(--status-danger-text)]",
            "group-data-[invalid]/input:block",
            sizes.iconTrailing,
            tooltipClassName,
          )}
        />
      ) : null}

      {type === "password" ? (
        <button
          aria-label="Toggle password visibility"
          className={join(
            "absolute flex cursor-pointer items-center justify-center text-[color:var(--text-muted)]",
            "transition duration-[100ms] ease-linear",
            "hover:text-[color:var(--text-primary)] focus:text-[color:var(--text-primary)] focus:outline-hidden",
            sizes.iconTrailing,
          )}
          disabled={isDisabledControl}
          onClick={() => setIsPasswordVisible(!isPasswordVisible)}
          type="button"
        >
          {isPasswordVisible ? (
            <EyeOff aria-hidden="true" className="size-[16px] stroke-[2.25px]" />
          ) : (
            <Eye aria-hidden="true" className="size-[16px] stroke-[2.25px]" />
          )}
        </button>
      ) : null}

      {shortcut ? (
        <div
          className={join(
            "pointer-events-none absolute inset-y-[2px] right-[2px] z-10 hidden items-center",
            "rounded-r-[inherit] bg-linear-to-r from-transparent to-[var(--bg-surface)] to-40% pl-[32px] md:flex",
            sizes.shortcut,
          )}
        >
          <span
            aria-hidden="true"
            className={join(
              "pointer-events-none rounded-[var(--radius-sm)] px-[4px] py-px",
              "text-[length:12px] leading-[18px] font-medium text-[color:var(--text-muted)]",
              "ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] select-none ring-inset",
            )}
          >
            {typeof shortcut === "string" ? shortcut : "⌘K"}
          </span>
        </div>
      ) : null}
    </div>
  );
};

InputBase.displayName = "InputBase";

export interface InputProps extends InputBaseProps {
  /** Optional label; suppressed when rendered inside our FormField. */
  label?: string;
  /** Optional helper text; suppressed when rendered inside our FormField. */
  hint?: ReactNode;
  /** Hides the required indicator next to a standalone label. */
  hideRequiredIndicator?: boolean;
}

/**
 * Field-aware input: forwards FormField's id/name/required/error/help contract
 * to the native control while exposing Untitled UI's label/hint surface.
 */
export const Input = ({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  hideRequiredIndicator,
  hint,
  id,
  label,
  name,
  required,
  size = "md",
  className,
  ...props
}: InputProps) => {
  const field = useContext(FieldContext);
  const generatedId = useId().replace(/:/g, "");
  const controlId = field?.id ?? id ?? `input-${generatedId}`;
  const hintId = `${controlId}-hint`;
  const describedBy = [
    ariaDescribedBy,
    field?.error ? field.errorId : field?.helpText ? field.helpId : undefined,
    !field && hint ? hintId : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  const invalid = field?.error ? true : ariaInvalid === true || ariaInvalid === "true";
  const isRequired = field ? field.required : required ?? props.isRequired;
  const standalone = !field;

  return (
    <div
      data-input-wrapper
      data-input-size={size}
      className="group flex h-max w-full flex-col items-start justify-start gap-[6px]"
    >
      {standalone && label ? (
        <label
          data-label="true"
          htmlFor={controlId}
          className="flex cursor-default items-center gap-[2px] text-[length:14px] leading-[20px] font-medium text-[color:var(--text-secondary)]"
        >
          {label}
          <span
            aria-hidden="true"
            className={join(
              "hidden text-[color:var(--brand-700)]",
              isRequired && !hideRequiredIndicator && "block",
              invalid && "text-[color:var(--status-danger-text)]",
            )}
          >
            *
          </span>
        </label>
      ) : null}

      <InputBase
        {...props}
        aria-describedby={describedBy || undefined}
        aria-invalid={invalid || undefined}
        className={className}
        id={controlId}
        name={field?.name ?? name}
        required={isRequired}
        size={size}
      />

      {standalone && hint ? (
        <span
          className={join(
            "text-[length:14px] leading-[20px] text-[color:var(--text-secondary)]",
            size === "sm" && "text-[length:12px] leading-[18px]",
            invalid && "text-[color:var(--status-danger-text)]",
          )}
          id={hintId}
        >
          {hint}
        </span>
      ) : null}
    </div>
  );
};

Input.displayName = "Input";
