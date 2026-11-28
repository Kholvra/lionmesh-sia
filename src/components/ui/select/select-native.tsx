"use client";
/*
 * Provenance — source: https://github.com/untitleduico/react/tree/main/components/base/select/select-native.tsx
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 * Rewire: colors/spacing/radius/shadow/type/motion utilities → globals.css v2 tokens;
 * @untitledui/icons ChevronDown → lucide-react ChevronDown (same glyph);
 * CLI-emitted /tmp and @/utils import paths → local ./_upstream paths;
 * minimal FormField adapter supplies id/name/required/aria-invalid/describedby;
 * `placeholder` renders a disabled empty option (native controls have no separate trigger).
 */

import { type SelectHTMLAttributes, useId } from "react";
import { ChevronDown } from "lucide-react";
import { HintText } from "./_upstream/hint-text";
import { Label } from "./_upstream/label";
import { cx } from "./_upstream/cx";
import { useNativeSelectFieldProps } from "./field-adapter";

interface NativeSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size" | "aria-invalid"> {
    /** Text rendered in a label above the select and linked to it by a generated id. */
    label?: string;
    /** Helper text rendered below the select and referenced by its `aria-describedby`. */
    hint?: string;
    /** Additional classes merged onto the native select element. Use `className` to style the wrapper around it instead. */
    selectClassName?: string;
    /** Controls the select's padding, text size, and the size of the chevron. Ignored when the select sits inside an `InputGroup`, which imposes its own sizing. */
    size?: "sm" | "md" | "lg";
    /** The options to render. Each entry becomes an `option` element showing `label` and submitting `value`. */
    options: { label: string; value: string; disabled?: boolean }[];
    /** Placeholder shown as a disabled empty option; keeps FormField required validation honest. */
    placeholder?: string;
    /** ARIA invalid state; the FormField adapter accepts boolean values only. */
    "aria-invalid"?: boolean | "true" | "false";
}

const styles = {
    sm: {
        root: "py-[var(--space-2)] pl-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
        icon: "size-[var(--space-4)] right-[calc(var(--space-2)+var(--space-1)/2)] stroke-[2.25px]",
    },
    md: {
        root: "py-[var(--space-2)] pl-[var(--space-3)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        icon: "size-[var(--space-4)] stroke-[2.25px] right-[var(--space-3)]",
    },
    lg: {
        root: "py-[calc(var(--space-2)+var(--space-1)/2)] px-[calc(var(--space-3)+var(--space-1)/2)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
        icon: "size-[var(--space-5)] right-[var(--space-3)]",
    },
};

export const NativeSelect = ({ label, hint, options, className, selectClassName, size = "md", placeholder, ...props }: NativeSelectProps) => {
    const fieldProps = useNativeSelectFieldProps(props);
    const id = useId();
    const selectId = fieldProps.id ?? `select-native-${id}`;
    const hintId = `select-native-hint-${id}`;
    const describedBy = [fieldProps["aria-describedby"], hint ? hintId : undefined].filter(Boolean).join(" ") || undefined;

    return (
        <div className={cx("w-full in-data-input-wrapper:w-max", className)}>
            {label && (
                <Label htmlFor={selectId} id={selectId} className="mb-[calc(var(--space-1)*1.5)]">
                    {label}
                </Label>
            )}

            <div className="relative grid w-full items-center">
                <select
                    {...fieldProps}
                    id={selectId}
                    aria-describedby={describedBy}
                    aria-labelledby={selectId}
                    className={cx(
                        "appearance-none rounded-[var(--radius-md)] bg-[var(--bg-surface)] font-medium text-[color:var(--text-primary)] shadow-[var(--shadow-sm)] ring-[length:var(--border-width-default)] ring-[color:var(--border-input)] outline-hidden transition duration-[var(--motion-fast)] ease-linear ring-inset placeholder:text-[color:var(--text-muted)] focus-visible:ring-[length:var(--focus-ring-width)] focus-visible:ring-[color:var(--border-focus-dark)] disabled:cursor-not-allowed disabled:opacity-50",

                        styles[size].root,

                        // Styles when the select is within an `InputGroup`
                        "in-data-input-wrapper:flex in-data-input-wrapper:h-full in-data-input-wrapper:gap-[var(--space-1)] in-data-input-wrapper:bg-inherit in-data-input-wrapper:px-[var(--space-3)] in-data-input-wrapper:py-[var(--space-2)] in-data-input-wrapper:font-normal in-data-input-wrapper:text-[color:var(--text-secondary)] in-data-input-wrapper:shadow-none in-data-input-wrapper:ring-transparent in-data-input-wrapper:in-data-[size=sm]:text-[length:var(--font-size-body-sm)]",
                        // Styles for the select when `TextField` is disabled
                        "in-data-input-wrapper:group-disabled:pointer-events-none in-data-input-wrapper:group-disabled:cursor-not-allowed in-data-input-wrapper:group-disabled:bg-transparent",
                        // Common styles for sizes and border radius within `InputGroup`
                        "in-data-input-wrapper:in-data-leading:rounded-r-none in-data-input-wrapper:in-data-trailing:rounded-l-none in-data-input-wrapper:in-data-[input-size=lg]:py-[calc(var(--space-2)+var(--space-1)/2)] in-data-input-wrapper:in-data-[input-size=md]:py-[var(--space-2)] in-data-input-wrapper:in-data-[input-size=md]:pl-[var(--space-3)] in-data-input-wrapper:in-data-[input-size=sm]:text-[length:var(--font-size-body-sm)]",
                        // For "leading" dropdown within `InputGroup`
                        "in-data-input-wrapper:in-data-leading:pr-[calc(var(--space-4)+var(--space-1)/2)] in-data-input-wrapper:in-data-leading:in-data-[input-size=lg]:pl-[calc(var(--space-3)+var(--space-1)/2)] in-data-input-wrapper:in-data-leading:in-data-[input-size=md]:pr-[calc(var(--space-4)+var(--space-1)/2)] in-data-input-wrapper:in-data-leading:in-data-[input-size=md]:pl-[var(--space-3)] in-data-input-wrapper:in-data-leading:in-data-[input-size=sm]:pr-[calc(var(--space-3)+var(--space-1)/2)]",
                        // For "trailing" dropdown within `InputGroup`
                        "in-data-input-wrapper:in-data-trailing:in-data-[input-size=lg]:pr-[var(--space-8)] in-data-input-wrapper:in-data-trailing:in-data-[input-size=md]:pr-[calc(var(--space-8)-var(--space-1)/2)] in-data-input-wrapper:in-data-trailing:in-data-[input-size=sm]:pr-[calc(var(--space-6)+var(--space-1)/2)]",
                        (fieldProps["aria-invalid"] === true || fieldProps["aria-invalid"] === "true") && "ring-[color:var(--status-danger-text)]",
                        selectClassName,
                    )}
                >
                    {placeholder !== undefined && (
                        <option value="" disabled>
                            {placeholder}
                        </option>
                    )}
                    {options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>

                <ChevronDown
                    aria-hidden="true"
                    className={cx(
                        "pointer-events-none absolute text-[color:var(--text-muted)]",

                        styles[size].icon,
                        // Styles for the icon when the select is within an `InputGroup`
                        "in-data-input-wrapper:right-0 in-data-input-wrapper:size-[var(--space-4)] in-data-input-wrapper:stroke-[2.625px]",
                        // For "trailing" dropdown within `InputGroup`
                        "in-data-input-wrapper:in-data-trailing:in-data-[input-size=md]:right-[var(--space-3)] in-data-input-wrapper:in-data-trailing:in-data-[input-size=sm]:right-[var(--space-3)]",
                    )}
                />
            </div>

            {hint && (
                <HintText className="mt-[var(--space-2)]" id={hintId}>
                    {hint}
                </HintText>
            )}
        </div>
    );
};
