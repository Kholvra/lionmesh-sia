"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/select-footer.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: colors/spacing utilities → globals.css v2 tokens; CLI @/utils/cx path → ./_upstream/cx.
 */

import type { ReactNode } from "react";
import { useContext } from "react";
import type { SelectState as AriaSelectState } from "react-aria-components";
import { SelectStateContext as AriaSelectStateContext } from "react-aria-components";
import { cx } from "./_upstream/cx";
import type { SelectFooterContent, SelectItemType } from "./select-shared";

/** Renders `footer` content inside the select popover, passing it the select's React Aria state when it is a function. */
export const SelectFooterSlot = <M extends "single" | "multiple">({ footer }: { footer: SelectFooterContent<M> }) => {
    const state = useContext(AriaSelectStateContext) as AriaSelectState<SelectItemType, M> | null;

    if (typeof footer !== "function") return footer;
    if (!state) return null;

    return footer(state);
};

interface SelectFooterProps {
    /** The footer actions, usually one or more `Button` elements. */
    children?: ReactNode;
    /** Additional class name. */
    className?: string;
}

/** A bordered action row pinned to the bottom of the select popover. */
export const SelectFooter = ({ children, className }: SelectFooterProps) => (
    <div className={cx("flex items-center justify-between gap-[var(--space-3)] border-t border-[color:var(--border-subtle)] p-[var(--space-3)]", className)}>{children}</div>
);
