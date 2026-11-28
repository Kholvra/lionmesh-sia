"use client";

/*
 * Provenance — Untitled UI React, Select popover
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/popover.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - React Aria `Popover` + placement state (react-aria-components is not
 *    installed) → a positioned <div>; `direction` replaces RAC `placement`.
 *  - Upstream animate-in/animate-out utilities (plugin not installed) →
 *    our `animate-slide-down` / `animate-fade-in` utilities and --motion-* tokens.
 *  - rounded-lg/shadow-lg/ring-secondary/bg-primary/py-1 → --radius-lg,
 *    --shadow-md, --border-subtle, --bg-surface, --space-2.
 *  - 14rem/16rem/20rem max heights → calc(--control-height * 6/7/9); no
 *    dedicated list-height token exists (see report gap).
 */

import type { ReactNode } from "react";

import { cx, type SelectSize } from "./select-shared";

export interface SelectPopoverProps {
  /** Applies the upstream per-size height cap. */
  size: SelectSize;
  /** Opens below (default) or above the trigger. */
  direction?: "down" | "up";
  className?: string;
  children: ReactNode;
}

export const Popover = ({ size, direction = "down", className, children }: SelectPopoverProps) => (
  <div
    className={cx(
      "absolute left-0 z-30 w-full origin-top overflow-x-hidden overflow-y-auto rounded-[var(--radius-lg)] bg-[var(--bg-surface)] py-[var(--space-2)] shadow-[var(--shadow-md)] ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] outline-hidden ring-inset will-change-transform animate-slide-down",
      direction === "up" ? "bottom-full mb-[var(--space-2)]" : "top-full mt-[var(--space-2)]",
      size === "sm" && "max-h-[calc(var(--control-height)*6)]",
      size === "md" && "max-h-[calc(var(--control-height)*7)]",
      size === "lg" && "max-h-[calc(var(--control-height)*9)]",
      className,
    )}
  >
    {children}
  </div>
);
