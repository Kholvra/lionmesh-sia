"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export type SubmitButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type SubmitButtonSize = "sm" | "md" | "lg";

export type SubmitButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children?: ReactNode;
  /** Busy aliases cover `pending`, `loading`, and `busy` call sites. */
  busy?: boolean;
  pending?: boolean;
  loading?: boolean;
  /** Kept for call-site compatibility; busy now keeps the visible label. */
  busyLabel?: ReactNode;
  variant?: SubmitButtonVariant;
  size?: SubmitButtonSize;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
};

const baseClass = [
  "inline-flex items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-md)] font-semibold",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:bg-[var(--ink-50)] disabled:text-[color:var(--ink-300)] disabled:opacity-70",
].join(" ");

const variantClass: Record<SubmitButtonVariant, string> = {
  primary:
    "border-0 bg-[var(--brand-500)] text-[color:var(--text-on-brand)] hover:not-disabled:bg-[var(--brand-600)] hover:not-disabled:text-[color:var(--text-on-brand-pressed)]",
  secondary:
    "border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--ink-50)]",
  ghost:
    "border-0 bg-transparent text-[color:var(--ink-800)] hover:not-disabled:bg-[var(--ink-50)]",
  danger:
    "border-[length:var(--border-width-default)] border-solid border-[var(--status-danger-bg)] bg-[var(--bg-surface)] text-[color:var(--status-danger-text)] hover:not-disabled:bg-[var(--status-danger-bg)]",
};

const sizeClass: Record<SubmitButtonSize, string> = {
  sm: "min-h-[var(--button-sm-height)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  md: "min-h-[var(--control-height)] px-[var(--space-4)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
  lg: "min-h-[var(--button-lg-height)] px-[var(--space-5)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
};

/** Shared class builder so links and buttons in a footer stay identical. */
export function submitButtonClassName({
  busy = false,
  className,
  disabled = false,
  size = "md",
  variant = "primary",
}: {
  busy?: boolean;
  className?: string;
  disabled?: boolean;
  size?: SubmitButtonSize;
  variant?: SubmitButtonVariant;
} = {}): string {
  const classes = [
    baseClass,
    variantClass[variant],
    sizeClass[size],
    busy ? "cursor-wait" : disabled ? "cursor-not-allowed" : "cursor-pointer",
  ];
  if (className) classes.push(className);
  return classes.join(" ");
}

/** Action button: keeps its label visible while busy; aria-busy/data-busy mark the state. */
export function SubmitButton({
  busy,
  busyLabel = "Memproses...",
  children,
  className,
  disabled,
  fullWidth,
  leadingIcon,
  loading,
  pending,
  size = "md",
  trailingIcon,
  type = "submit",
  variant = "primary",
  ...props
}: SubmitButtonProps) {
  const isBusy = Boolean(busy || pending || loading);
  void busyLabel;

  return (
    <button
      {...props}
      aria-busy={isBusy || undefined}
      className={`${submitButtonClassName({ busy: isBusy, className, disabled: Boolean(disabled || isBusy), size, variant })}${fullWidth ? " w-full" : ""}`}
      data-busy={isBusy ? "true" : undefined}
      disabled={disabled || isBusy}
      type={type}
    >
      <>
        {leadingIcon}
        {children}
        {trailingIcon}
      </>
    </button>
  );
}
