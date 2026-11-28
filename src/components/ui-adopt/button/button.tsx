/**
 * ADOPTED from coss ui — https://coss.com/ui/docs/components/button
 * Source: cosscom/ui (https://github.com/cosscom/ui),
 *   apps/ui/public/r/button.json → registry/default/ui/button.tsx
 * License: MIT — Copyright (c) 2025 coss.com and Origin UI.
 * Adopted: 2026-11-28.
 *
 * Changes from source (rewire list):
 * - All colors → SIA v2 tokens (--brand-*, --ink-*, --status-*, --text-*, --bg-*, --border-*).
 * - All spacing → --space-*, control heights → --control-height / --button-sm-height /
 *   --button-lg-height / --icon-target-size; radius → --radius-sm / --radius-md / --radius-lg;
 *   motion → --motion-fast; focus ring → --focus-ring-width / --focus-ring-offset.
 * - Replaced `cva` with local typed variant/size maps (class-variance-authority is not installed).
 * - Replaced registry `cn` (clsx + tailwind-merge) with a local join; no new dependencies.
 * - Replaced registry `Spinner` import with local ./spinner.
 * - Added our busy contract: aria-busy + data-busy, label stays visible, cursor-wait,
 *   native disabled; `busy`/`pending` are aliases of `loading` for SubmitButton parity.
 * - Guarded every hover/pressed style with `:not(:disabled)` (`not-disabled:`).
 * - Dropped `disabled:pointer-events-none` so `cursor-wait` stays visible while busy.
 * - Dropped colored shadows / inset-shadows / `before:` ring and dark-mode variants:
 *   no matching tokens (light-only design system).
 */
"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type * as React from "react";

import { Spinner } from "./spinner";

const baseClass = [
  "relative inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--radius-lg)] border border-solid border-[length:var(--border-width-default)] font-semibold text-[length:var(--font-size-body)] leading-[var(--line-height-body)] outline-none",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-[var(--icon-target-size)] pointer-coarse:after:min-w-[var(--icon-target-size)]",
  "focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]",
  "disabled:bg-[var(--ink-50)] disabled:text-[color:var(--ink-300)] disabled:opacity-70",
  "data-busy:select-none data-loading:select-none",
  "[&_svg:not([class*='size-'])]:size-[var(--space-4)] [&_svg]:pointer-events-none [&_svg]:shrink-0",
].join(" ");

const sizeClass = {
  xs: "min-h-[calc(var(--button-sm-height)-var(--space-1))] gap-[var(--space-1)] rounded-[var(--radius-sm)] px-[var(--space-2)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]",
  sm: "min-h-[var(--button-sm-height)] gap-[var(--space-1)] px-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  default: "min-h-[var(--control-height)] gap-[var(--space-2)] px-[var(--space-4)]",
  lg: "min-h-[var(--button-lg-height)] gap-[var(--space-2)] px-[var(--space-5)]",
  xl: "min-h-[var(--icon-target-size)] gap-[var(--space-2)] px-[var(--space-5)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]",
  "icon-xs": "size-[calc(var(--button-sm-height)-var(--space-1))] rounded-[var(--radius-sm)]",
  "icon-sm": "size-[var(--button-sm-height)]",
  icon: "size-[var(--control-height)]",
  "icon-lg": "size-[var(--button-lg-height)]",
  "icon-xl": "size-[var(--icon-target-size)]",
} as const;

const variantClass = {
  default:
    "border-[color:var(--brand-500)] bg-[var(--brand-500)] text-[color:var(--text-on-brand)] hover:not-disabled:bg-[var(--brand-600)] hover:not-disabled:text-[color:var(--text-on-brand-pressed)] data-pressed:bg-[var(--brand-600)]",
  destructive:
    "border-[color:var(--status-danger-text)] bg-[var(--status-danger-text)] text-[color:var(--text-inverse)] hover:not-disabled:opacity-90 data-pressed:opacity-90",
  "destructive-outline":
    "border-[color:var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--status-danger-text)] hover:not-disabled:bg-[var(--status-danger-bg)] data-pressed:bg-[var(--status-danger-bg)]",
  ghost:
    "border-transparent bg-transparent text-[color:var(--ink-800)] hover:not-disabled:bg-[var(--ink-50)] data-pressed:bg-[var(--ink-50)]",
  link:
    "border-transparent bg-transparent text-[color:var(--text-link)] underline-offset-[var(--space-1)] hover:not-disabled:underline data-pressed:underline",
  outline:
    "border-[color:var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--ink-50)] data-pressed:bg-[var(--ink-50)]",
  secondary:
    "border-transparent bg-[var(--ink-50)] text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--ink-100)] data-pressed:bg-[var(--ink-100)]",
} as const;

export type ButtonVariant = keyof typeof variantClass;
export type ButtonSize = keyof typeof sizeClass;

export interface ButtonVariantsOptions {
  busy?: boolean;
  className?: string;
  disabled?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
}

/** coss-shaped class builder; also replaces our `submitButtonClassName` for Link call sites. */
export function buttonVariants({
  busy = false,
  className,
  disabled = false,
  size = "default",
  variant = "default",
}: ButtonVariantsOptions = {}): string {
  return [
    baseClass,
    variantClass[variant],
    sizeClass[size],
    busy ? "cursor-wait" : disabled ? "cursor-not-allowed" : "cursor-pointer",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

export interface ButtonProps extends useRender.ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** SubmitButton aliases: `busy` and `pending` behave exactly like `loading`. */
  busy?: boolean;
  pending?: boolean;
}

export function Button({
  busy = false,
  children,
  className,
  disabled: disabledProp,
  loading = false,
  pending = false,
  render,
  size,
  variant,
  ...props
}: ButtonProps): React.ReactElement {
  const isBusy = Boolean(busy || pending || loading);
  const isDisabled = Boolean(disabledProp || isBusy);
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] = render
    ? undefined
    : "button";

  const defaultProps = {
    children: (
      <>
        {children}
        {isBusy && (
          <Spinner
            className="pointer-events-none"
            data-slot="button-loading-indicator"
          />
        )}
      </>
    ),
    className: buttonVariants({
      busy: isBusy,
      className,
      disabled: isDisabled,
      size,
      variant,
    }),
    "aria-busy": isBusy || undefined,
    "aria-disabled": isBusy || undefined,
    "data-busy": isBusy ? "true" : undefined,
    "data-loading": isBusy ? "" : undefined,
    "data-slot": "button",
    disabled: isDisabled,
    type: typeValue,
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}
