/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/tags/base-components/tag-close-x.tsx
 * Docs: https://untitledui.com/react/components/tags
 * Adopted: 2026-11-28
 * Rewire: icon swap XClose → X (lucide-react, same close glyph); `@/utils/cx`
 *   → ./cx; p/size → --space-* tokens; rounded-[3px] → --radius-sm;
 *   quaternary/focus colors → --text-muted / --text-primary / --border-focus;
 *   duration-100 → --motion-fast; raw stroke widths kept (no stroke token).
 *   ring-1 → ring-[length:var(--border-width-default)], outline-2 → outline-[length:var(--focus-ring-width)].
 */
"use client";

import type { RefAttributes } from "react";
import { X } from "lucide-react";
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components";
import { cx } from "./cx";

interface TagCloseXProps extends AriaButtonProps, RefAttributes<HTMLButtonElement> {
    size?: "sm" | "md" | "lg";
    className?: string;
}

const styles = {
    sm: { root: "p-[calc(var(--space-1)/2)]", icon: "size-[calc(var(--space-2)+var(--space-1)/2)] stroke-[3.6px]" },
    md: { root: "p-[calc(var(--space-1)/2)]", icon: "size-[var(--space-3)] stroke-[2.86px]" },
    lg: { root: "p-[calc(var(--space-1)*0.75)]", icon: "size-[calc(var(--space-3)+var(--space-1)/2)] stroke-3" },
};

export const TagCloseX = ({ size = "md", className, ...otherProps }: TagCloseXProps) => {
    return (
        <AriaButton
            slot="remove"
            aria-label="Remove this tag"
            className={cx(
                "flex cursor-pointer rounded-[var(--radius-sm)] text-[color:var(--text-muted)] outline-transparent transition duration-[var(--motion-fast)] ease-linear hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--border-focus)] disabled:cursor-not-allowed",
                styles[size].root,
                className,
            )}
            {...otherProps}
        >
            <X className={cx("[transition:inherit]", styles[size].icon)} />
        </AriaButton>
    );
};
