/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/avatar/base-components/avatar-add-button.tsx
 * Docs: https://untitledui.com/react/components/avatar
 * Adopted: 2026-11-28
 * Rewire: icon swap Plus (@untitledui/icons) → Plus (lucide-react, same plus glyph);
 *   ../tooltip, `@/utils/cx` → ../cx; sizes → --space-*; colors → --border-*
 *   / --bg-* / --text-* tokens; rounded-full → --radius-full;
 *   duration-100 → --motion-fast; `transition-inherit-all` (unavailable
 *   Untitled UI utility) → `[transition:inherit]`.
 *   ring-1 → ring-[length:var(--border-width-default)], outline-2 → outline-[length:var(--focus-ring-width)].
 */
"use client";

import { Plus } from "lucide-react";
import type { ButtonProps as AriaButtonProps } from "react-aria-components";
import { Tooltip as AriaTooltip, TooltipTrigger as AriaTooltipTrigger } from "../tooltip";
import { cx } from "../cx";

const sizes = {
    xs: { root: "size-[var(--space-6)]", icon: "size-[var(--space-4)]" },
    sm: { root: "size-[var(--space-8)]", icon: "size-[var(--space-4)]" },
    md: { root: "size-[var(--space-10)]", icon: "size-[var(--space-5)]" },
};

interface AvatarAddButtonProps extends AriaButtonProps {
    size: "xs" | "sm" | "md";
    title?: string;
    className?: string;
}

export const AvatarAddButton = ({ size, className, title = "Add user", ...props }: AvatarAddButtonProps) => (
    <AriaTooltip title={title}>
        <AriaTooltipTrigger
            {...props}
            aria-label={title}
            className={cx(
                "flex cursor-pointer items-center justify-center rounded-[var(--radius-full)] border border-dashed border-[color:var(--border-input)] bg-[var(--bg-surface)] text-[color:var(--text-muted)] outline-[color:var(--border-focus)] transition duration-[var(--motion-fast)] ease-linear hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-offset-2 disabled:opacity-50",
                sizes[size].root,
                className,
            )}
        >
            <Plus className={cx("text-current [transition:inherit]", sizes[size].icon)} />
        </AriaTooltipTrigger>
    </AriaTooltip>
);
