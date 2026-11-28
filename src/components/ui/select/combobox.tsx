"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/combobox.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: colors/spacing/radius/shadow/type/motion utilities → globals.css v2 tokens;
 * @untitledui/icons SearchLg → lucide-react Search (same glyph); CLI-emitted /tmp,
 * @/hooks and @/utils import paths → local ./ and ./_upstream paths; minimal
 * FieldContext adapter adds id/name/required/invalid/describedby plumbing.
 */

import type { FC, FocusEventHandler, PointerEventHandler, ReactNode, Ref, RefAttributes } from "react";
import { isValidElement, useCallback, useContext, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { ComboBoxProps as AriaComboBoxProps, GroupProps as AriaGroupProps, ListBoxProps as AriaListBoxProps } from "react-aria-components";
import { ComboBox as AriaComboBox, Group as AriaGroup, Input as AriaInput, ListBox as AriaListBox, ComboBoxStateContext } from "react-aria-components";
import { HintText } from "./_upstream/hint-text";
import { Label } from "./_upstream/label";
import { Popover } from "./popover";
import { type CommonProps, SelectContext, type SelectItemType, sizes } from "./select-shared";
import { useResizeObserver } from "./_upstream/use-resize-observer";
import { cx } from "./_upstream/cx";
import { isReactComponent } from "./_upstream/is-react-component";
import { useSelectFieldProps } from "./field-adapter";

interface ComboBoxProps extends Omit<AriaComboBoxProps<SelectItemType>, "children" | "items">, RefAttributes<HTMLDivElement>, CommonProps {
    /** Whether to pin a ⌘K key hint to the right edge of the input. It is hidden below the medium breakpoint. */
    shortcut?: boolean;
    /** The options to render in the dropdown. When `children` is a function it is called once per item to render it. */
    items?: SelectItemType[];
    /** Additional classes merged onto the dropdown popover, which is sized to match the input. */
    popoverClassName?: string;
    /** Additional classes merged onto the ⌘K hint container, useful for adjusting its fade and spacing. */
    shortcutClassName?: string;
    /** Leading icon component displayed before the input. */
    icon?: FC | ReactNode;
    /** The dropdown contents: either `Select.Item` elements, or a render function called with each entry of `items`. */
    children: AriaListBoxProps<SelectItemType>["children"];
}

interface ComboBoxValueProps extends AriaGroupProps {
    /** Controls the field's padding, text size, and icon size. */
    size: "sm" | "md" | "lg";
    /** Whether to pin the ⌘K key hint to the right edge of the field. */
    shortcut: boolean;
    /** Text shown in the input while it is empty. */
    placeholder?: string;
    /** Additional classes merged onto the ⌘K hint container. */
    shortcutClassName?: string;
    /** Leading icon rendered before the input. Falls back to a search icon when omitted. */
    icon?: FC | ReactNode;
    /** Whether clicking the input opens the dropdown, including when the input already has focus. */
    opensOnClick?: boolean;
    /** Fires when focus moves into the field. Used to re-measure the field so the popover matches its width. */
    onFocus?: FocusEventHandler;
    /** Fires when the pointer enters the field. Used to re-measure the field so the popover matches its width. */
    onPointerEnter?: PointerEventHandler;
    /** Ref to the field wrapper. It anchors the popover and provides the width it is sized to. */
    ref?: Ref<HTMLDivElement>;
}

const ComboBoxValue = ({ size, shortcut, placeholder, shortcutClassName, icon: IconProp, opensOnClick, ref, ...otherProps }: ComboBoxValueProps) => {
    const state = useContext(ComboBoxStateContext);

    const value = state?.selectedItem?.value || null;
    const inputValue = state?.inputValue || null;

    const first = inputValue?.split(value?.supportingText)?.[0] || "";
    const last = inputValue?.split(first)[1];

    // React Aria opens the dropdown on focus only, so a click on an input that already has
    // focus (after a selection or Escape) has to open it here.
    const openOnClick = () => {
        if (state && !state.isOpen) state.open(null, "focus");
    };

    return (
        <AriaGroup
            ref={ref}
            {...otherProps}
            className={({ isFocusWithin, isDisabled, isInvalid }) =>
                cx(
                    "relative flex w-full items-center gap-[var(--space-2)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-input)] outline-hidden transition-shadow duration-[var(--motion-fast)] ease-linear ring-inset",
                    isDisabled && "cursor-not-allowed opacity-50",
                    isFocusWithin && "ring-[length:var(--focus-ring-width)] ring-[color:var(--border-focus-dark)]",
                    isInvalid && "ring-[color:var(--status-danger-bg)]",
                    isInvalid && isFocusWithin && "ring-[length:var(--focus-ring-width)] ring-[color:var(--status-danger-text)]",

                    // Icon styles
                    "*:data-icon:shrink-0 *:data-icon:text-[color:var(--text-muted)]",

                    sizes[size].root,
                )
            }
        >
            {isReactComponent(IconProp) ? (
                <IconProp data-icon className="pointer-events-none" aria-hidden="true" />
            ) : isValidElement(IconProp) ? (
                IconProp
            ) : (
                <Search data-icon className="pointer-events-none" aria-hidden="true" />
            )}

            <div className="relative flex w-full items-center">
                {inputValue && (
                    <span className={cx("absolute top-1/2 z-0 inline-flex w-full -translate-y-1/2 truncate", sizes[size].textContainer)} aria-hidden="true">
                        <p className={cx("font-medium text-[color:var(--text-primary)]", sizes[size].text)}>{first}</p>
                        {last && <p className={cx("-ml-[calc(var(--space-1)*0.75)] text-[color:var(--text-secondary)]", sizes[size].text)}>{last}</p>}
                    </span>
                )}

                <AriaInput
                    placeholder={placeholder}
                    onClick={opensOnClick ? openOnClick : undefined}
                    className={cx(
                        "z-10 w-full appearance-none bg-transparent text-transparent caret-[color:var(--text-primary)] placeholder:text-[color:var(--text-muted)] focus:outline-hidden disabled:cursor-not-allowed",
                        sizes[size].text,
                    )}
                />
            </div>

            {shortcut && (
                <div
                    className={cx(
                        "absolute inset-y-0.5 right-0.5 z-10 hidden items-center rounded-r-[inherit] bg-linear-to-r from-transparent to-[var(--bg-surface)] to-40% pl-[var(--space-8)] md:flex",
                        sizes[size].shortcut,
                        shortcutClassName,
                    )}
                >
                    <span
                        className="pointer-events-none rounded px-[var(--space-1)] py-px text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-medium text-[color:var(--text-muted)] ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)] select-none ring-inset"
                        aria-hidden="true"
                    >
                        ⌘K
                    </span>
                </div>
            )}
        </AriaGroup>
    );
};

export const ComboBox = ({
    placeholder = "Search",
    shortcut = true,
    size = "md",
    children,
    items,
    shortcutClassName,
    icon,
    hideRequiredIndicator,
    menuTrigger = "focus",
    ...otherProps
}: ComboBoxProps) => {
    const placeholderRef = useRef<HTMLDivElement>(null);
    const [popoverWidth, setPopoverWidth] = useState("");
    const fieldProps = useSelectFieldProps(otherProps);

    // Resize observer for popover width
    const onResize = useCallback(() => {
        if (!placeholderRef.current) return;

        const divRect = placeholderRef.current?.getBoundingClientRect();

        setPopoverWidth(divRect.width + "px");
    }, [placeholderRef, setPopoverWidth]);

    useResizeObserver({
        ref: placeholderRef,
        box: "border-box",
        onResize,
    });

    return (
        <SelectContext.Provider value={{ size }}>
            <AriaComboBox menuTrigger={menuTrigger} {...fieldProps}>
                {(state) => (
                    <div className="flex flex-col gap-[calc(var(--space-1)*1.5)]">
                        {otherProps.label && (
                            <Label isRequired={hideRequiredIndicator ? false : state.isRequired} isInvalid={state.isInvalid} tooltip={otherProps.tooltip}>
                                {otherProps.label}
                            </Label>
                        )}

                        <ComboBoxValue
                            ref={placeholderRef}
                            placeholder={placeholder}
                            shortcut={shortcut}
                            shortcutClassName={shortcutClassName}
                            icon={icon}
                            size={size}
                            opensOnClick={menuTrigger === "focus" && !otherProps.isReadOnly}
                            // This is a workaround to correctly calculating the trigger width
                            // while using ResizeObserver wasn't 100% reliable.
                            onFocus={onResize}
                            onPointerEnter={onResize}
                        />

                        <Popover size={size} triggerRef={placeholderRef} style={{ width: popoverWidth }} className={otherProps.popoverClassName}>
                            <AriaListBox items={items} className="size-full outline-hidden">
                                {children}
                            </AriaListBox>
                        </Popover>

                        {otherProps.hint && (
                            <HintText isInvalid={state.isInvalid} className={cx(size === "sm" && "text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]")}>
                                {otherProps.hint}
                            </HintText>
                        )}
                    </div>
                )}
            </AriaComboBox>
        </SelectContext.Provider>
    );
};
