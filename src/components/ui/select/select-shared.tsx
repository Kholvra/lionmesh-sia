"use client";

/*
 * Provenance — Untitled UI React, Select (shared types and tokens)
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/select-shared.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - Upstream `sizes` utilities (py-2, px-3, gap-2, text-sm, text-md, ...) →
 *    our --space-* / --font-size-* / --line-height-* tokens. The 2.5px and 3.5px
 *    spacing steps used upstream have no token: rounded to --space-3/--space-4.
 *  - Upstream React Aria `SelectState` footer type → local `SelectStateView`
 *    (react-aria-components is not installed; see select.tsx for the full note).
 *  - `getSelectableKeys` (React Aria collection API) omitted: no equivalent
 *    headless collection state exists locally; footer callbacks receive the
 *    local state view instead.
 *  - `cx` is local; the upstream `@/utils/cx` helper does not exist here.
 *  - `LeadingIcon` is local: upstream inlined Avatar/isReactComponent checks.
 */

import type { FC, ReactNode } from "react";
import { createContext, isValidElement } from "react";

export type SelectSize = "sm" | "md" | "lg";

export type SelectItemType = {
  /** Unique identifier for the item. Also the submitted value. */
  id: string | number;
  /** The primary display text. */
  label?: string;
  /** Submitted value override when it differs from the id. */
  value?: string;
  /** Avatar image URL. */
  avatarUrl?: string;
  /** Whether the item is disabled. */
  isDisabled?: boolean;
  /** Secondary text displayed alongside the label. */
  supportingText?: string;
  /** Leading icon component or element. */
  icon?: FC | ReactNode;
  /** Inserts a separator above the item. */
  divider?: boolean;
  /** Selection indicator config forwarded from `Select.Item` descriptors. */
  selectionIndicator?: "checkmark" | "checkbox" | "none";
  selectionIndicatorAlign?: "left" | "right";
};

export interface CommonProps {
  /** Helper text displayed below the control. */
  hint?: string;
  /** Field label displayed above the control and linked with aria-labelledby. */
  label?: string;
  /** Tooltip text for the help icon next to the label. */
  tooltip?: string;
  /** @default "md" */
  size?: SelectSize;
  /** Text shown while no item is selected. */
  placeholder?: string;
  /** Hide the required indicator in the label. */
  hideRequiredIndicator?: boolean;
}

/** Local counterpart of React Aria's select state, passed to footer renderers. */
export type SelectStateView = {
  isOpen: boolean;
  value: string;
  setValue: (value: string) => void;
  open: () => void;
  close: () => void;
  toggle: () => void;
};

/** Content for the `footer` prop: a node, or a function receiving select state. */
export type SelectFooterContent<M extends "single" | "multiple" = "single"> =
  | ReactNode
  | ((state: SelectStateView & { readonly selectionMode?: M }) => ReactNode);

export const sizes: Record<SelectSize, {
  root: string;
  withIcon: string;
  text: string;
  textContainer: string;
  shortcut: string;
}> = {
  sm: {
    root: "py-[var(--space-2)] pl-[var(--space-3)] pr-[var(--space-3)] gap-[var(--space-2)] *:data-icon:h-[var(--space-4)] *:data-icon:w-[var(--space-4)]",
    withIcon: "",
    text: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    textContainer: "gap-x-[var(--space-2)]",
    shortcut: "pr-[var(--space-3)]",
  },
  md: {
    root: "px-[var(--space-3)] py-[var(--space-2)] gap-[var(--space-2)] *:data-icon:h-[var(--space-5)] *:data-icon:w-[var(--space-5)]",
    withIcon: "",
    text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    textContainer: "gap-x-[var(--space-2)]",
    shortcut: "pr-[var(--space-3)]",
  },
  lg: {
    root: "px-[var(--space-3)] py-[var(--space-3)] gap-[var(--space-2)] *:data-icon:h-[var(--space-5)] *:data-icon:w-[var(--space-5)]",
    withIcon: "",
    text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    textContainer: "gap-x-[var(--space-2)]",
    shortcut: "pr-[var(--space-4)]",
  },
};

export const SelectContext = createContext<{ size: SelectSize }>({ size: "md" });

/** Joins truthy class fragments (local equivalent of upstream `cx`). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Renders a leading icon supplied as a component reference or a React element. */
export const LeadingIcon = ({ icon }: { icon?: FC | ReactNode }) => {
  if (typeof icon === "function") {
    const Icon = icon;
    return <Icon data-icon aria-hidden="true" />;
  }
  if (isValidElement(icon)) return icon;
  return null;
};
