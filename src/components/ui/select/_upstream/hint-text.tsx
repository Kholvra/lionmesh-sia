/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/input/hint-text.tsx
 * Docs: https://untitledui.com/react/components/input
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ./cx; text sizes → --font-size-* / --line-height-*
 *   token pairs; tertiary → --text-secondary; error → --status-danger-text.
 */
"use client";

import type { ReactNode, Ref } from "react";
import type { TextProps as AriaTextProps } from "react-aria-components";
import { Text as AriaText } from "react-aria-components";
import { cx } from "./cx";

interface HintTextProps extends AriaTextProps {
    /** Indicates that the hint text is an error message. */
    isInvalid?: boolean;
    /** Ref to the underlying text element. */
    ref?: Ref<HTMLElement>;
    /** Controls the hint's text size; `sm` renders it one step smaller. The text also shrinks automatically inside a small input field. */
    size?: "sm" | "md";
    /** The helper text, or the error message when `isInvalid` is set. */
    children: ReactNode;
}

export const HintText = ({ isInvalid, className, size = "md", ...props }: HintTextProps) => {
    return (
        <AriaText
            {...props}
            slot={isInvalid ? "errorMessage" : "description"}
            className={cx(
                "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]",

                // Size
                size === "sm" && "text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]",
                "in-data-[input-size=sm]:text-[length:var(--font-size-caption)] in-data-[input-size=sm]:leading-[var(--line-height-caption)]",

                // Invalid state
                isInvalid && "text-[color:var(--status-danger-text)]",
                "group-invalid:text-[color:var(--status-danger-text)]",

                className,
            )}
        />
    );
};

HintText.displayName = "HintText";
