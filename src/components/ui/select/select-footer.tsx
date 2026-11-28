"use client";

/*
 * Provenance — Untitled UI React, Select footer
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/select-footer.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - React Aria `SelectState` passed to a render-function footer → local
 *    `SelectStateView` (react-aria-components is not installed).
 */

import type { ReactNode } from "react";


import { cx, type SelectStateView } from "./select-shared";
import type { SelectFooterContent } from "./select-shared";

export const SelectFooter = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx("flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-[var(--space-3)] py-[var(--space-2)]", className)}>
    {children}
  </div>
);

/** Resolves a footer node or a callback receiving the local select state. */
export const SelectFooterSlot = ({ footer, state }: { footer: SelectFooterContent; state: SelectStateView }) => (
  <>{typeof footer === "function" ? footer(state) : footer}</>
);
