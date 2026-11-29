"use client";

/**
 * Provenance
 * Source project: Untitled UI React (https://github.com/untitleduico/react)
 *   component: components/base/textarea/textarea.tsx
 *   (label/hint surface mirrors components/base/input/label.tsx and hint-text.tsx)
 *   docs: https://untitledui.com/react/components/textareas
 * License: MIT, Copyright (c) 2025 Untitled UI
 *   (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28; vanilla-ized: 2026-11-29
 * Rewire (vanilla rule): upstream structure/behavior/props/spacing-px/radius/
 *   shadow/motion stay verbatim; ONLY color values map to SIA v2 tokens:
 *   bg-primary → --bg-surface, ring-primary → --border-input, ring-brand →
 *   --border-focus-dark, ring-error_subtle → --status-danger-bg, ring-error →
 *   --status-danger-text, text-primary → --text-primary, placeholder →
 *   --text-muted, text-secondary/tertiary → --text-secondary,
 *   text-fg-quaternary → --text-muted, text-fg-quaternary_hover →
 *   --text-primary, text-brand-tertiary → --brand-700, text-error-primary →
 *   --status-danger-text, shadow-xs → --shadow-sm. Duration-100ms / 200ms and
 *   ease-linear are upstream literals (not remapped).
 * - The upstream base64 SVG resize handle is restored, but its two hard-coded
 *   grays are read from tokens at runtime (light handle → --ink-200,
 *   dark handle → --text-muted); no upstream hex survives. No dark-mode
 *   color of its own is invented — the dark handle uses our muted token.
 * - react-aria-components TextField/TextArea → native elements (not installed
 *   here); native validation and FieldContext id/name/required/error/help
 *   plumbing are kept and invisible. @untitledui/icons → lucide-react
 *   (HelpCircle → CircleHelp); Tooltip → title-bearing native help button.
 * - Backward-compatible aliases retained for existing call sites: isInvalid,
 *   textAreaClassName (applied to the control), textAreaRef, TextAreaSize API.
 */

import {
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { CircleHelp } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import { FieldContext } from "@/components/ui/form-context";

export type TextAreaSize = "sm" | "md";

export interface TextAreaBaseProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> {
  /** Text scale and padding. @default "md" */
  size?: TextAreaSize;
  /** Overrides the invalid styling. */
  isInvalid?: boolean;
  /** Upstream alias for the native disabled attribute. */
  isDisabled?: boolean;
  /** Upstream alias for the native required attribute. */
  isRequired?: boolean;
  /** Ref for the native textarea. */
  ref?: Ref<HTMLTextAreaElement>;
}

/** Upstream getResizeHandleBg, with the color supplied by an SIA token. */
const getResizeHandleBg = (color: string) =>
  `url(data:image/svg+xml;base64,${btoa(
    `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 2L2 10" stroke="${color}" stroke-linecap="round"/><path d="M11 7L7 11" stroke="${color}" stroke-linecap="round"/></svg>`,
  )})`;

// Upstream p-3 text-sm / px-3.5 py-3 text-md from
// components/base/textarea/textarea.tsx (4px spacing scale, text-sm 14/20, text-md 16/24).
const SIZES: Record<TextAreaSize, string> = {
  sm: "p-[12px] text-[length:14px] leading-[20px]",
  md: "px-[14px] py-[12px] text-[length:16px] leading-[24px]",
};

const CONTROL_CLASS = [
  "w-full scroll-py-[12px] rounded-[var(--radius-md)] bg-[var(--bg-surface)]",
  "text-[color:var(--text-primary)] shadow-[var(--shadow-sm)]",
  "ring-[length:var(--border-width-default)] ring-inset",
  "transition duration-[100ms] ease-linear",
  "placeholder:text-[color:var(--text-muted)]",
  "autofill:rounded-[var(--radius-md)] autofill:text-[color:var(--text-primary)] focus:outline-hidden",
  "[&::-webkit-resizer]:bg-(image:--resize-handle-bg) [&::-webkit-resizer]:bg-contain",
  "dark:[&::-webkit-resizer]:bg-(image:--resize-handle-bg-dark)",
].join(" ");

function join(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

/** Bare control: no label/hint, all native textarea attributes passed through. */
export const TextAreaBase = ({
  ref,
  size = "md",
  isInvalid,
  isDisabled,
  isRequired,
  disabled,
  required,
  "aria-invalid": ariaInvalid,
  className,
  ...props
}: TextAreaBaseProps) => {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const isDisabledControl = disabled || isDisabled;
  const invalid = isInvalid ?? (ariaInvalid === true || ariaInvalid === "true");

  // Colors must come from our tokens, not from a literal baked into the SVG.
  // The CSS custom properties are attached after mount so server markup is stable.
  useEffect(() => {
    const node = localRef.current;
    if (!node) return;
    const rootStyle = getComputedStyle(document.documentElement);
    const handleColor = rootStyle.getPropertyValue("--ink-200").trim();
    const handleColorDark = rootStyle.getPropertyValue("--text-muted").trim();
    node.style.setProperty("--resize-handle-bg", getResizeHandleBg(handleColor));
    node.style.setProperty("--resize-handle-bg-dark", getResizeHandleBg(handleColorDark));
  }, []);

  const assignRef = (node: HTMLTextAreaElement | null) => {
    localRef.current = node;
    if (typeof ref === "function") {
      ref(node);
    } else if (ref && typeof ref === "object") {
      ref.current = node;
    }
  };

  return (
    <textarea
      {...props}
      ref={assignRef}
      aria-invalid={ariaInvalid ?? (invalid ? true : undefined)}
      required={isRequired ?? required}
      disabled={isDisabledControl}
      className={join(
        CONTROL_CLASS,
        invalid ? "ring-[color:var(--status-danger-bg)]" : "ring-[color:var(--border-input)]",
        "focus:ring-[length:var(--focus-ring-width)]",
        invalid
          ? "focus:ring-[color:var(--status-danger-text)]"
          : "focus:ring-[color:var(--border-focus-dark)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        SIZES[size],
        className,
      )}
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
  /** Class name for the native textarea (upstream textAreaClassName). */
  textAreaClassName?: string;
  /** Ref for the native textarea (upstream textAreaRef). */
  textAreaRef?: Ref<HTMLTextAreaElement>;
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
  ref,
  required,
  size = "md",
  textAreaClassName,
  textAreaRef,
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
  const invalid = field?.error ? true : ariaInvalid === true || ariaInvalid === "true";
  const isRequired = field ? field.required : required ?? props.isRequired;
  const standalone = !field;

  const controlRef = useRef<HTMLTextAreaElement | null>(null);
  useImperativeHandle(ref, () => controlRef.current!, []);
  useImperativeHandle(textAreaRef, () => controlRef.current!, []);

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
          {tooltip ? (
            <button
              aria-label={tooltip}
              className={join(
                "cursor-pointer text-[color:var(--text-muted)] transition duration-[200ms] ease-linear",
                "hover:text-[color:var(--text-primary)] focus:text-[color:var(--text-primary)]",
              )}
              title={tooltip}
              type="button"
            >
              <CircleHelp aria-hidden="true" className="size-[16px]" />
            </button>
          ) : null}
        </label>
      ) : null}

      <TextAreaBase
        {...props}
        aria-describedby={describedBy || undefined}
        aria-invalid={invalid || undefined}
        className={join(textAreaClassName, className)}
        id={controlId}
        name={field?.name ?? name}
        ref={controlRef}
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

TextArea.displayName = "TextArea";
