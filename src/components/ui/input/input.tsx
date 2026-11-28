"use client";

/**
 * Provenance
 * Source project: Untitled UI React (https://github.com/untitleduico/react)
 *   component: components/base/input/input.tsx
 *   docs: https://untitledui.com/react/components/inputs
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Changes (rewire):
 *   - Replaced react-aria-components TextField/Group/Input with native elements
 *     (not installed here); kept native id / aria-invalid / aria-describedby /
 *     required passthrough and added FieldContext integration so our FormField
 *     still owns id, name, required, error and help wiring.
 *   - Rewired every color, spacing, radius, size and motion value to our
 *     globals.css v2 tokens; flattened Untitled UI's inset ring into our
 *     border + focus-outline treatment and dropped its shadow.
 *   - Replaced @untitledui/icons with lucide-react; the Untitled UI Tooltip
 *     is mapped to a native title-bearing help button (no tooltip package here).
 *   - Ported leading icon / prefix / leading-trailing addons / password toggle /
 *     shortcut as adornments on one control; English names and comments.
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

import { FieldContext } from "@/components/ui/form-context";

export type InputSize = "sm" | "md" | "lg";
/** Any lucide-style icon (accepts className and aria-hidden) can be used as the leading icon. */
export type AdornmentIcon = ComponentType<{ "aria-hidden"?: boolean; className?: string }>;

export interface InputBaseProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> {
  /** Control height/text scale. @default "md" */
  size?: InputSize;
  /** Leading icon component (lucide-style). */
  icon?: AdornmentIcon;
  /** Visual prefix rendered inside the same box as the input. */
  prefix?: ReactNode;
  /** Leading addon rendered with visual separation from the input. */
  leadingAdornment?: ReactNode;
  /** Trailing addon rendered with visual separation from the input. */
  trailingAdornment?: ReactNode;
  /** Keyboard shortcut badge (true renders the default command badge). */
  shortcut?: string | boolean;
  /** Help text exposed on hover/focus via a trailing help button. */
  tooltip?: string;
  /** Overrides the invalid styling of the wrapper. */
  isInvalid?: boolean;
  /** Class name for the wrapper element. */
  wrapperClassName?: string;
  /** Class name for the native input. */
  inputClassName?: string;
  /** Extra class name for the leading icon. */
  iconClassName?: string;
  /** Ref for the wrapper element. */
  groupRef?: Ref<HTMLDivElement>;
  /** Ref for the native input. */
  ref?: Ref<HTMLInputElement>;
}

type SizeClasses = {
  control: string;
  leadingPad: string;
  trailingPad: string;
  icon: string;
  iconInlineStart: string;
  iconInlineEnd: string;
  shortcutPad: string;
};

const SIZES: Record<InputSize, SizeClasses> = {
  sm: {
    control:
      "h-[var(--button-sm-height)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    leadingPad: "ps-[var(--space-8)]",
    trailingPad: "pe-[var(--space-8)]",
    icon: "h-[var(--space-4)] w-[var(--space-4)]",
    iconInlineStart: "start-[var(--space-3)]",
    iconInlineEnd: "end-[var(--space-3)]",
    shortcutPad: "pe-[var(--space-12)]",
  },
  md: {
    control:
      "h-[var(--control-height)] px-[var(--space-3)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    leadingPad: "ps-[var(--space-10)]",
    trailingPad: "pe-[var(--space-10)]",
    icon: "h-[var(--space-4)] w-[var(--space-4)]",
    iconInlineStart: "start-[var(--space-3)]",
    iconInlineEnd: "end-[var(--space-3)]",
    shortcutPad: "pe-[var(--space-16)]",
  },
  lg: {
    control:
      "h-[var(--button-lg-height)] px-[var(--space-4)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]",
    leadingPad: "ps-[calc(var(--space-10)+var(--space-1))]",
    trailingPad: "pe-[calc(var(--space-10)+var(--space-1))]",
    icon: "h-[var(--space-5)] w-[var(--space-5)]",
    iconInlineStart: "start-[var(--space-4)]",
    iconInlineEnd: "end-[var(--space-4)]",
    shortcutPad: "pe-[var(--space-16)]",
  },
};

const WRAPPER_CLASS = [
  "relative flex w-full flex-row items-center gap-[var(--space-1)]",
  "rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)]",
  "bg-[var(--bg-surface)]",
  "transition-[border-color,background-color] duration-[var(--motion-fast)] ease-out motion-reduce:duration-[var(--motion-none)]",
  "focus-within:border-[var(--border-focus)] focus-within:outline-[length:var(--focus-ring-width)] focus-within:outline-[color:var(--border-focus)] focus-within:outline-offset-[var(--focus-ring-offset)]",
].join(" ");

const INPUT_CLASS = [
  "m-0 w-full min-w-0 bg-transparent",
  "text-[color:var(--text-primary)]",
  "placeholder:text-[color:var(--text-muted)]",
  "disabled:cursor-not-allowed disabled:text-[color:var(--text-muted)]",
  "focus-visible:outline-none",
  "[&[type=number]]:tabular-nums [&[type=number]]:text-end",
].join(" ");

const ICON_CLASS = [
  "pointer-events-none absolute flex-none items-center text-[color:var(--text-muted)]",
].join(" ");

const ACTION_CLASS = [
  "absolute flex flex-none cursor-pointer items-center justify-center rounded-[var(--radius-sm)]",
  "text-[color:var(--text-muted)]",
  "transition-[color] duration-[var(--motion-fast)] ease-out motion-reduce:duration-[var(--motion-none)]",
  "hover:text-[color:var(--text-secondary)] focus-visible:text-[color:var(--text-secondary)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:cursor-not-allowed",
].join(" ");

const ADDON_CLASS = "flex flex-none items-center text-[color:var(--text-muted)]";

function join(...classes: (string | undefined | false)[]): string {
  return classes.filter(Boolean).join(" ");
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
  isInvalid,
  disabled,
  readOnly,
  "aria-invalid": ariaInvalid,
  className,
  wrapperClassName,
  inputClassName,
  iconClassName,
  type = "text",
  ...props
}: InputBaseProps) => {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === "password";
  const invalid = isInvalid ?? (ariaInvalid === true || ariaInvalid === "true");
  const hasLeading = Boolean(Icon || prefix || leadingAdornment);
  const hasTrailing = Boolean(
    trailingAdornment || tooltip || shortcut || invalid || isPassword,
  );
  const sizes = SIZES[size];

  return (
    <div
      ref={groupRef}
      className={join(
        WRAPPER_CLASS,
        disabled && "cursor-not-allowed bg-[var(--bg-subtle)] text-[color:var(--text-muted)]",
        readOnly && "border-transparent bg-[var(--bg-subtle)]",
        !disabled && !readOnly && "hover:border-[var(--ink-400)]",
        invalid && "border-[var(--status-danger-text)]",
        invalid && "focus-within:outline-[color:var(--status-danger-text)]",
        wrapperClassName,
      )}
    >
      {Icon ? (
        <Icon
          aria-hidden={true}
          className={join(
            ICON_CLASS,
            sizes.icon,
            sizes.iconInlineStart,
            iconClassName,
          )}
        />
      ) : null}

      {prefix ? (
        <span className={join(ADDON_CLASS, "pointer-events-none ps-[var(--space-3)] text-[length:var(--font-size-body)]")}>
          {prefix}
        </span>
      ) : null}

      {leadingAdornment ? (
        <span className={ADDON_CLASS}>{leadingAdornment}</span>
      ) : null}

      <input
        {...props}
        ref={ref}
        aria-invalid={ariaInvalid ?? (invalid ? true : undefined)}
        className={join(
          INPUT_CLASS,
          sizes.control,
          hasLeading && sizes.leadingPad,
          hasTrailing && sizes.trailingPad,
          shortcut && sizes.shortcutPad,
          className,
          inputClassName,
        )}
        disabled={disabled}
        readOnly={readOnly}
        type={isPassword && passwordVisible ? "text" : type}
      />

      {trailingAdornment ? (
        <span className={ADDON_CLASS}>{trailingAdornment}</span>
      ) : null}

      {tooltip && !isPassword ? (
        <button
          aria-label={tooltip}
          className={join(ACTION_CLASS, sizes.icon, sizes.iconInlineEnd)}
          disabled={disabled}
          title={tooltip}
          type="button"
        >
          <CircleHelp aria-hidden="true" className={sizes.icon} />
        </button>
      ) : null}

      {invalid && !isPassword && !tooltip ? (
        <Info
          aria-hidden="true"
          className={join(ICON_CLASS, sizes.icon, sizes.iconInlineEnd)}
        />
      ) : null}

      {isPassword ? (
        <button
          aria-label={passwordVisible ? "Hide password" : "Show password"}
          className={join(ACTION_CLASS, sizes.icon, sizes.iconInlineEnd)}
          disabled={disabled}
          onClick={() => setPasswordVisible((visible) => !visible)}
          type="button"
        >
          {passwordVisible ? (
            <EyeOff aria-hidden="true" className={sizes.icon} />
          ) : (
            <Eye aria-hidden="true" className={sizes.icon} />
          )}
        </button>
      ) : null}

      {shortcut ? (
        <span
          aria-hidden="true"
          className={join(
            "pointer-events-none absolute inline-flex items-center rounded-[var(--radius-sm)]",
            "border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] bg-[var(--bg-subtle)]",
            "px-[var(--space-2)] py-[var(--space-1)]",
            "text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]",
            sizes.iconInlineEnd,
          )}
        >
          {typeof shortcut === "string" ? shortcut : "⌘K"}
        </span>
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
 * to the native control while exposing Untitled UI's adornment surface.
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
  const invalid = field?.error ? true : ariaInvalid;
  const isRequired = field ? field.required : required;
  const standalone = !field;

  return (
    <div className="flex w-full flex-col gap-[var(--space-2)]">
      {standalone && label ? (
        <label
          className="text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)] text-[color:var(--text-primary)]"
          htmlFor={controlId}
        >
          {label}
          {isRequired && !hideRequiredIndicator ? (
            <span aria-hidden="true" className="ms-[var(--space-1)] text-[color:var(--status-danger-text)]">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <InputBase
        {...props}
        aria-describedby={describedBy || undefined}
        aria-invalid={invalid}
        className={className}
        id={controlId}
        name={field?.name ?? name}
        required={isRequired}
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

Input.displayName = "Input";
