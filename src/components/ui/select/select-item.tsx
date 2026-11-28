"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/select-item.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: colors/spacing/radius/type utilities → globals.css v2 tokens;
 * @untitledui/icons Check → lucide-react Check (same glyph); CLI-emitted /tmp and
 * @/utils import paths → local ./_upstream paths.
 */

import { isValidElement, useContext } from "react";
import { Check } from "lucide-react";
import type { ListBoxItemProps as AriaListBoxItemProps } from "react-aria-components";
import { ListBoxItem as AriaListBoxItem, Text as AriaText } from "react-aria-components";
import { Avatar } from "./_upstream/avatar";
import { CheckboxBase } from "./_upstream/checkbox";
import { cx } from "./_upstream/cx";
import { isReactComponent } from "./_upstream/is-react-component";
import type { SelectItemType } from "./select-shared";
import { SelectContext } from "./select-shared";

const sizes = {
    sm: {
        root: "p-[var(--space-2)] pr-[calc(var(--space-2)+var(--space-1)/2)] gap-[var(--space-2)] *:data-icon:size-[var(--space-4)] *:data-icon:stroke-[2.25px]",
        text: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
        textContainer: "gap-x-[calc(var(--space-1)*1.5)]",
        check: "size-[var(--space-4)] stroke-[2.25px]",
        checkbox: "sm" as const,
    },
    md: {
        root: "p-[var(--space-2)] pr-[calc(var(--space-2)+var(--space-1)/2)] gap-[var(--space-2)] *:data-icon:size-[var(--space-5)]",
        text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        textContainer: "gap-x-[var(--space-2)]",
        check: "size-[var(--space-5)]",
        checkbox: "sm" as const,
    },
    lg: {
        root: "p-[calc(var(--space-2)+var(--space-1)/2)] pl-[var(--space-2)] gap-[var(--space-2)] *:data-icon:size-[var(--space-5)]",
        text: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        textContainer: "gap-x-[var(--space-2)]",
        check: "size-[var(--space-5)]",
        checkbox: "md" as const,
    },
};

interface SelectItemProps extends Omit<AriaListBoxItemProps<SelectItemType>, "id">, SelectItemType {
    /** The selection indicator to be displayed on the item. */
    selectionIndicator?: "checkmark" | "checkbox" | "none";
    /** The alignment of the selection indicator. */
    selectionIndicatorAlign?: "left" | "right";
}

export const SelectItem = ({
    label,
    id,
    value,
    avatarUrl,
    supportingText,
    isDisabled,
    icon: Icon,
    className,
    children,
    selectionIndicator = "checkmark",
    selectionIndicatorAlign = "right",
    ...props
}: SelectItemProps) => {
    const { size } = useContext(SelectContext);

    const labelOrChildren = label || (typeof children === "string" ? children : "");
    const textValue = supportingText ? labelOrChildren + " " + supportingText : labelOrChildren;

    const isLeft = selectionIndicatorAlign === "left";

    return (
        <AriaListBoxItem
            id={id}
            value={
                value ?? {
                    id,
                    label: labelOrChildren,
                    avatarUrl,
                    supportingText,
                    isDisabled,
                    icon: Icon,
                }
            }
            textValue={textValue}
            isDisabled={isDisabled}
            {...props}
            className={(state) =>
                cx("w-full py-px outline-hidden", size === "sm" ? "px-[var(--space-1)]" : "px-[calc(var(--space-1)*1.5)]", typeof className === "function" ? className(state) : className)
            }
        >
            {(state) => (
                <div
                    className={cx(
                        "flex cursor-pointer items-center rounded-[var(--radius-sm)] outline-hidden select-none",
                        (state.isFocused || state.isHovered || (state.isSelected && selectionIndicator !== "checkbox")) && "bg-[var(--bg-subtle)]",
                        state.isDisabled && "cursor-not-allowed opacity-50",
                        state.isFocusVisible && "ring-[length:var(--focus-ring-width)] ring-[color:var(--border-focus)] ring-inset",

                        // Icon styles
                        "*:data-icon:shrink-0 *:data-icon:text-[color:var(--text-muted)]",

                        sizes[size].root,
                    )}
                >
                    {isLeft && selectionIndicator === "checkbox" && (
                        <CheckboxBase size={sizes[size].checkbox} isSelected={state.isSelected} isDisabled={state.isDisabled} />
                    )}

                    {avatarUrl ? (
                        <Avatar aria-hidden="true" size="xs" src={avatarUrl} alt={label} className={cx(size === "sm" && "size-[var(--space-5)]")} />
                    ) : isReactComponent(Icon) ? (
                        <Icon data-icon aria-hidden="true" />
                    ) : isValidElement(Icon) ? (
                        Icon
                    ) : null}

                    <div className={cx("flex w-full min-w-0 flex-1 flex-wrap", sizes[size].textContainer)}>
                        <AriaText slot="label" className={cx("truncate font-medium whitespace-nowrap text-[color:var(--text-primary)]", sizes[size].text)}>
                            {label || (typeof children === "function" ? children(state) : children)}
                        </AriaText>

                        {supportingText && (
                            <AriaText slot="description" className={cx("whitespace-nowrap text-[color:var(--text-secondary)]", sizes[size].text)}>
                                {supportingText}
                            </AriaText>
                        )}
                    </div>

                    {state.isSelected && selectionIndicator === "checkmark" && (
                        <Check aria-hidden="true" className={cx("ml-auto text-[color:var(--brand-700)]", sizes[size].check)} />
                    )}

                    {!isLeft && selectionIndicator === "checkbox" && (
                        <CheckboxBase size={sizes[size].checkbox} isSelected={state.isSelected} isDisabled={state.isDisabled} className="ml-auto" />
                    )}
                </div>
            )}
        </AriaListBoxItem>
    );
};
