/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/tags/base-components/tag-close-x.tsx
 * Docs: https://untitledui.com/react/components/tags
 * Adopted: 2026-11-28
 * Rewire: colors only → globals.css v2 tokens; upstream structure, spacing, radii,
 *          shadows, motion and behavior kept verbatim; lucide icon swaps and local
 *          import paths only; provenance header added.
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
    sm: { root: "p-0.5", icon: "size-2.5 stroke-[3.6px]" },
    md: { root: "p-0.5", icon: "size-3 stroke-[2.86px]" },
    lg: { root: "p-0.75", icon: "size-3.5 stroke-3" },
};

export const TagCloseX = ({ size = "md", className, ...otherProps }: TagCloseXProps) => {
    return (
        <AriaButton
            slot="remove"
            aria-label="Remove this tag"
            className={cx(
                "flex cursor-pointer rounded-[3px] text-[color:var(--text-muted)] outline-transparent transition duration-100 ease-linear hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--border-focus)] disabled:cursor-not-allowed",
                styles[size].root,
                className,
            )}
            {...otherProps}
        >
            <X className={cx("transition-inherit-all", styles[size].icon)} />
        </AriaButton>
    );
};
