"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/select-shared.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: upstream spacing/typography utilities → globals.css v2 space/font-size/line-height
 * tokens (half-step sizes expressed as token calc expressions). Structure/API unchanged.
 */

import type { FC, ReactNode } from "react";
import { createContext } from "react";
import type { SelectState as AriaSelectState, Key } from "react-aria-components";

export type SelectItemType = {
    /** Unique identifier for the item. */
    id: string | number;
    /** The primary display text. */
    label?: string;
    /** Avatar image URL. */
    avatarUrl?: string;
    /** Whether the item is disabled. */
    isDisabled?: boolean;
    /** Secondary text displayed alongside the label. */
    supportingText?: string;
    /** Leading icon component or element. */
    icon?: FC | ReactNode;
};

export interface CommonProps {
    /** Helper text displayed below the input. */
    hint?: string;
    /** Field label displayed above the input. */
    label?: string;
    /** Tooltip text for the help icon next to the label. */
    tooltip?: string;
    /**
     * The size of the component.
     * @default "md"
     */
    size?: "sm" | "md" | "lg";
    /** Placeholder text when no value is selected. */
    placeholder?: string;
    /** Whether to hide the required indicator from the label. */
    hideRequiredIndicator?: boolean;
}

export const sizes = {
    sm: {
        root: "py-[var(--space-2)] pl-[var(--space-3)] pr-[calc(var(--space-2)+var(--space-1)/2)] gap-[var(--space-2)] *:data-icon:size-[var(--space-4)] *:data-icon:stroke-[2.25px]",
        withIcon: "",
        text: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
        textContainer: "gap-x-[calc(var(--space-1)*1.5)]",
        shortcut: "pr-[calc(var(--space-2)+var(--space-1)/2)]",
    },
    md: {
        root: "py-[var(--space-2)] px-[var(--space-3)] gap-[var(--space-2)] *:data-icon:size-[var(--space-5)]",
        withIcon: "",
        text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        textContainer: "gap-x-[calc(var(--space-1)*1.5)]",
        shortcut: "pr-[calc(var(--space-2)+var(--space-1)/2)]",
    },
    lg: {
        root: "py-[calc(var(--space-2)+var(--space-1)/2)] px-[calc(var(--space-3)+var(--space-1)/2)] gap-[var(--space-2)] *:data-icon:size-[var(--space-5)]",
        withIcon: "",
        text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        textContainer: "gap-x-[calc(var(--space-1)*1.5)]",
        shortcut: "pr-[var(--space-3)]",
    },
};

export const SelectContext = createContext<{ size: "sm" | "md" | "lg" }>({ size: "md" });

/** Content for the `footer` prop: a node, or a function that receives the select's React Aria state. */
export type SelectFooterContent<M extends "single" | "multiple"> = ReactNode | ((state: AriaSelectState<SelectItemType, M>) => ReactNode);

/**
 * Returns the keys of every enabled item in the collection, for "select all" actions.
 * Pass the result to `state.setValue()`: React Aria's Select ignores `selectionManager.selectAll()`
 * (https://github.com/adobe/react-spectrum/issues/10958).
 */
export const getSelectableKeys = (state: AriaSelectState<SelectItemType, "single" | "multiple">): Key[] =>
    [...state.collection.getKeys()].filter((key) => state.collection.getItem(key)?.type === "item" && !state.selectionManager.isDisabled(key));
