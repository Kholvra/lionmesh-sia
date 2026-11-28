"use client";

/*
 * Provenance — Untitled UI React, Select item
 * Source: https://github.com/untitleduico/react/tree/main/components/base/select/select-item.tsx
 * Docs:   https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - React Aria `ListBoxItem`/`AriaText`/`CheckboxBase` (react-aria-components is
 *    not installed) → a plain <li role="option">. Selection, hover and keyboard
 *    state are owned by Select (see select.tsx); this file keeps the same
 *    styling and selection-indicator API.
 *  - @untitledui/icons Check → lucide-react Check.
 *  - Upstream Avatar / isReactComponent → local img + shared LeadingIcon.
 *  - All utility colours/spacing/radii/font sizes → --status-*, --bg-*,
 *    --text-*, --border-*, --space-*, --radius-*, --font-size-* tokens.
 *  - `SelectItem` is a descriptor consumed by Select via `itemsFromChildren`
 *    because no headless collection state is available locally.
 */

import type { ReactNode } from "react";
import { Children, isValidElement } from "react";
import { Check } from "lucide-react";

import {
  cx,
  LeadingIcon,
  type SelectItemType,
  type SelectSize,
} from "./select-shared";

export interface SelectItemProps extends SelectItemType {
  children?: ReactNode;
}

const itemSizes: Record<SelectSize, {
  root: string;
  text: string;
  textContainer: string;
  check: string;
  checkbox: string;
}> = {
  sm: {
    root: "p-[var(--space-2)] pr-[var(--space-3)] gap-[var(--space-2)]",
    text: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
    textContainer: "gap-x-[var(--space-2)]",
    check: "h-[var(--space-4)] w-[var(--space-4)]",
    checkbox: "h-[var(--space-4)] w-[var(--space-4)]",
  },
  md: {
    root: "p-[var(--space-2)] pr-[var(--space-3)] gap-[var(--space-2)]",
    text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    textContainer: "gap-x-[var(--space-2)]",
    check: "h-[var(--space-5)] w-[var(--space-5)]",
    checkbox: "h-[var(--space-4)] w-[var(--space-4)]",
  },
  lg: {
    root: "p-[var(--space-3)] pl-[var(--space-2)] gap-[var(--space-2)]",
    text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
    textContainer: "gap-x-[var(--space-2)]",
    check: "h-[var(--space-5)] w-[var(--space-5)]",
    checkbox: "h-[var(--space-5)] w-[var(--space-5)]",
  },
};

/**
 * Declarative option descriptor used as `<Select.Item id="..." label="..." />`.
 * Select consumes these children before rendering; it never renders them directly.
 */
export const SelectItem = (_props: SelectItemProps) => null;

/** Extracts option descriptors from Select children (upstream: RAC Collection). */
export function itemsFromChildren(children: ReactNode): SelectItemType[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<SelectItemProps>(child) || child.type !== SelectItem) return [];
    const props = child.props;
    const label = props.label ?? (typeof props.children === "string" ? props.children : "");
    return [{
      ...props,
      id: props.id ?? props.value ?? label,
      label,
    }];
  });
}

type SelectItemViewProps = {
  /** Option to render. */
  item: SelectItemType;
  /** DOM id, targeted by the combobox's aria-activedescendant. */
  id: string;
  /** Whether this is the keyboard-active option. */
  active: boolean;
  /** Whether this option holds the current value. */
  selected: boolean;
  /** Select size, supplied by SelectContext. */
  size: SelectSize;
  /** Selection indicator config, from the descriptor. */
  selectionIndicator?: SelectItemProps["selectionIndicator"];
  selectionIndicatorAlign?: SelectItemProps["selectionIndicatorAlign"];
  onChoose: () => void;
  onHover: () => void;
  registerRef: (element: HTMLLIElement | null) => void;
};

/** Token-styled option row (upstream: the body of `SelectItem`). */
export const SelectItemView = ({
  item,
  id,
  active,
  selected,
  size,
  selectionIndicator = "checkmark",
  selectionIndicatorAlign = "right",
  onChoose,
  onHover,
  registerRef,
}: SelectItemViewProps) => {
  const styles = itemSizes[size];
  const isLeft = selectionIndicatorAlign === "left";
  const isDisabled = Boolean(item.isDisabled);

  return (
    <>
      {item.divider ? (
        <li aria-hidden="true" className="mx-[var(--space-2)] my-[var(--space-2)] border-t border-[var(--border-subtle)]" role="presentation" />
      ) : null}
      <li
        aria-disabled={isDisabled || undefined}
        aria-selected={selected}
        className={cx(
          "w-full px-[var(--space-2)] py-[var(--border-width-default)] outline-hidden",
          "flex cursor-pointer items-center rounded-[var(--radius-md)] outline-hidden select-none",
          (active || (selected && selectionIndicator !== "checkbox")) && "bg-[var(--bg-subtle)]",
          isDisabled && "cursor-not-allowed opacity-50",
          "[&_[data-icon]]:shrink-0",
          styles.root,
        )}
        id={id}
        onClick={onChoose}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => { if (!isDisabled) onHover(); }}
        ref={registerRef}
        role="option"
      >
        {isLeft && selectionIndicator === "checkbox" ? (
          <span
            aria-hidden="true"
            className={cx(
              "flex flex-none items-center justify-center rounded-[var(--radius-sm)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] text-[color:var(--text-on-brand)]",
              selected && "border-[var(--brand-500)] bg-[var(--brand-500)]",
              styles.checkbox,
            )}
          >
            {selected ? <Check className="h-[var(--space-3)] w-[var(--space-3)]" /> : null}
          </span>
        ) : null}

        {item.avatarUrl ? (
          <img alt="" aria-hidden="true" className={cx("flex-none rounded-[var(--radius-full)] object-cover", size === "sm" ? "h-[var(--space-5)] w-[var(--space-5)]" : "h-[var(--space-6)] w-[var(--space-6)]")} src={item.avatarUrl} />
        ) : (
          <LeadingIcon icon={item.icon} />
        )}

        <span className={cx("flex w-full min-w-0 flex-1 flex-wrap", styles.textContainer)}>
          <span className={cx("truncate font-medium whitespace-nowrap text-[color:var(--text-primary)]", styles.text)}>
            {item.label ?? ""}
          </span>
          {item.supportingText ? (
            <span className={cx("whitespace-nowrap text-[color:var(--text-secondary)]", styles.text)}>
              {item.supportingText}
            </span>
          ) : null}
        </span>

        {selected && selectionIndicator === "checkmark" ? (
          <Check aria-hidden="true" className={cx("ml-auto shrink-0 text-[color:var(--brand-700)]", styles.check)} />
        ) : null}

        {!isLeft && selectionIndicator === "checkbox" ? (
          <span
            aria-hidden="true"
            className={cx(
              "ml-auto flex flex-none items-center justify-center rounded-[var(--radius-sm)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)]",
              selected && "border-[var(--brand-500)] bg-[var(--brand-500)]",
              styles.checkbox,
            )}
          >
            {selected ? <Check className="h-[var(--space-3)] w-[var(--space-3)] text-[color:var(--text-on-brand)]" /> : null}
          </span>
        ) : null}
      </li>
    </>
  );
};

