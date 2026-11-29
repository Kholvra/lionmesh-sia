/**
 * ADOPTED from coss ui — https://coss.com/ui/docs/components/button
 * Source: cosscom/ui (https://github.com/cosscom/ui),
 *   apps/ui/public/r/button.json → registry/default/ui/button.tsx
 * License: MIT — Copyright (c) 2025 coss.com and Origin UI.
 * Adopted: 2026-11-28. Re-anchored to upstream verbatim (except colors): 2026-11-29.
 *
 * Rewire list (vanilla rule):
 * - Structure / props / spacing-px / radius / shadow recipes / motion are upstream
 *   verbatim (`h-*`, `px-[calc(--spacing(*)-1px)]`, `rounded-lg`, `size-4.5`,
 *   `transition-shadow`, `before:` ring, inset shadows, `pointer-coarse:after:`
 *   min-h-11/min-w-11, dark variants, `underline-offset-4`).
 * - ONLY color values map to SIA v2 tokens: cva theme colors → `--brand-*`,
 *   `--status-*`, `--text-*`, `--bg-*`, `--border-*`, `--ink-*`, `--white`;
 *   `--brand-500` + `--text-on-brand` (white); hover/pressed use upstream
 *   `/90` opacity recipe as color-mix (tech-lead call, replaces D-76
 *   follow-up solid `--brand-700`). GAP: upstream black/shadow palette has no exact token —
 *   nearest `--ink-950` used (reported).
 * - Focus ring: upstream glow recipe (`ring-2`, `ring-offset-1`) retained; only
 *   `ring-ring` / `ring-offset-background` recolored to `--border-focus` /
 *   `--bg-surface` (our flat 2px outline restyle is dropped).
 * - `cva` → local typed records (no class-variance-authority dep): KEPT DELIBERATE.
 *   `cn` (clsx + tailwind-merge) merges recipes with caller `className`, so
 *   caller overrides win conflicts; variants, sizes and busy semantics are intact.
 * - Registry `Spinner` → local ./spinner (same lucide loader, no new icon dep).
 * - Busy contract KEPT (allowed): `aria-busy`, `data-busy`, label stays visible,
 *   `cursor-wait`, native disabled, `busy`/`pending` aliases of `loading`. Hence
 *   upstream `data-loading:text-transparent`, the absolutely placed spinner and
 *   `disabled:pointer-events-none` yield to keep-label / cursor-wait.
 * - Hover guards `not-disabled:` KEPT (allowed); `type` explicitness KEPT.
 */
"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type * as React from "react";

import { cn } from "./cn";
import { Spinner } from "./spinner";

const baseClass = [
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border font-medium text-base outline-none transition-shadow",
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-lg)-1px)]",
  "pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11",
  "focus-visible:ring-2 focus-visible:ring-[color:var(--border-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-[color:var(--bg-surface)]",
  "disabled:opacity-64",
  "data-loading:select-none data-busy:select-none",
  "sm:text-sm [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:-mx-0.5 [&_svg]:shrink-0",
];

const sizeClass = {
  default: "h-9 px-[calc(--spacing(3)-1px)] sm:h-8",
  icon: "size-9 sm:size-8",
  "icon-lg": "size-10 sm:size-9",
  "icon-sm": "size-8 sm:size-7",
  "icon-xl":
    "size-11 sm:size-10 [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
  "icon-xs":
    "size-7 rounded-md before:rounded-[calc(var(--radius-md)-1px)] sm:size-6 not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-4 sm:not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-3.5",
  lg: "h-10 px-[calc(--spacing(3.5)-1px)] sm:h-9",
  sm: "h-8 gap-1.5 px-[calc(--spacing(2.5)-1px)] sm:h-7",
  xl: "h-11 px-[calc(--spacing(4)-1px)] text-lg sm:h-10 sm:text-base [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
  xs: "h-7 gap-1 rounded-md px-[calc(--spacing(2)-1px)] text-sm before:rounded-[calc(var(--radius-md)-1px)] sm:h-6 sm:text-xs [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
} as const;

const variantClass = {
  default:
    "not-disabled:inset-shadow-[0_1px_color-mix(in_srgb,var(--white)_16%,transparent)] border-[color:var(--brand-500)] bg-[var(--brand-500)] text-[color:var(--text-on-brand)] shadow-[color:color-mix(in_srgb,var(--brand-500)_24%,transparent)] shadow-xs hover:not-disabled:bg-[color-mix(in_srgb,var(--brand-500)_90%,transparent)] data-pressed:bg-[color-mix(in_srgb,var(--brand-500)_90%,transparent)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-on-brand)] [:active,[data-pressed]]:inset-shadow-[0_1px_color-mix(in_srgb,var(--ink-950)_8%,transparent)] [:disabled,:active,[data-pressed]]:shadow-none",
  destructive:
    "not-disabled:inset-shadow-[0_1px_color-mix(in_srgb,var(--white)_16%,transparent)] border-[color:var(--status-danger-text)] bg-[var(--status-danger-text)] text-[color:var(--text-inverse)] shadow-[color:color-mix(in_srgb,var(--status-danger-text)_24%,transparent)] shadow-xs hover:not-disabled:bg-[color-mix(in_srgb,var(--status-danger-text)_90%,transparent)] data-pressed:bg-[color-mix(in_srgb,var(--status-danger-text)_90%,transparent)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-inverse)] [:active,[data-pressed]]:inset-shadow-[0_1px_color-mix(in_srgb,var(--ink-950)_8%,transparent)] [:disabled,:active,[data-pressed]]:shadow-none",
  "destructive-outline":
    "border-[color:var(--border-input)] bg-[var(--bg-surface)] not-dark:bg-clip-padding text-[color:var(--status-danger-text)] shadow-[color:color-mix(in_srgb,var(--ink-950)_5%,transparent)] shadow-xs not-disabled:not-active:not-data-pressed:before:shadow-[0_1px_color-mix(in_srgb,var(--ink-950)_4%,transparent)] hover:not-disabled:border-[color:color-mix(in_srgb,var(--status-danger-text)_32%,transparent)] hover:not-disabled:bg-[color-mix(in_srgb,var(--status-danger-text)_4%,transparent)] data-pressed:border-[color:color-mix(in_srgb,var(--status-danger-text)_32%,transparent)] data-pressed:bg-[color-mix(in_srgb,var(--status-danger-text)_4%,transparent)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-primary)] dark:bg-[color-mix(in_srgb,var(--border-input)_32%,transparent)] dark:not-disabled:before:shadow-[0_-1px_color-mix(in_srgb,var(--white)_2%,transparent)] dark:not-disabled:not-active:not-data-pressed:before:shadow-[0_-1px_color-mix(in_srgb,var(--white)_6%,transparent)] [:disabled,:active,[data-pressed]]:shadow-none",
  ghost:
    "border-transparent text-[color:var(--text-primary)] hover:not-disabled:bg-[var(--ink-50)] data-pressed:bg-[var(--ink-50)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-primary)]",
  link:
    "border-transparent text-[color:var(--text-link)] underline-offset-4 hover:not-disabled:underline data-pressed:underline *:data-[slot=button-loading-indicator]:text-[color:var(--text-link)]",
  outline:
    "border-[color:var(--border-input)] bg-[var(--bg-surface)] not-dark:bg-clip-padding text-[color:var(--text-primary)] shadow-[color:color-mix(in_srgb,var(--ink-950)_5%,transparent)] shadow-xs not-disabled:not-active:not-data-pressed:before:shadow-[0_1px_color-mix(in_srgb,var(--ink-950)_4%,transparent)] hover:not-disabled:bg-[color-mix(in_srgb,var(--ink-50)_50%,transparent)] data-pressed:bg-[color-mix(in_srgb,var(--ink-50)_50%,transparent)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-primary)] dark:bg-[color-mix(in_srgb,var(--border-input)_32%,transparent)] dark:data-pressed:bg-[color-mix(in_srgb,var(--border-input)_64%,transparent)] dark:hover:bg-[color-mix(in_srgb,var(--border-input)_64%,transparent)] dark:not-disabled:before:shadow-[0_-1px_color-mix(in_srgb,var(--white)_2%,transparent)] dark:not-disabled:not-active:not-data-pressed:before:shadow-[0_-1px_color-mix(in_srgb,var(--white)_6%,transparent)] [:disabled,:active,[data-pressed]]:shadow-none",
  secondary:
    "border-transparent bg-[var(--ink-50)] text-[color:var(--text-primary)] hover:not-disabled:bg-[color-mix(in_srgb,var(--ink-50)_90%,transparent)] data-pressed:bg-[color-mix(in_srgb,var(--ink-50)_90%,transparent)] *:data-[slot=button-loading-indicator]:text-[color:var(--text-primary)] [:active,[data-pressed]]:bg-[color-mix(in_srgb,var(--ink-50)_80%,transparent)]",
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
  return cn(
    baseClass,
    variantClass[variant],
    sizeClass[size],
    // Busy-contract cursors override the upstream base `cursor-pointer`.
    busy ? "cursor-wait!" : disabled ? "cursor-not-allowed!" : undefined,
    className,
  );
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
