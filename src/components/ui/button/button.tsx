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
 *   min-h-11/min-w-11, `underline-offset-4`).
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

import { Spinner } from "./spinner";

import {
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
  type ButtonVariantsOptions,
} from "./button-variants";

export { buttonVariants };
export type { ButtonSize, ButtonVariant, ButtonVariantsOptions };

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
