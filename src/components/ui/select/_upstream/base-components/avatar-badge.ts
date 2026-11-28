/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/avatar/base-components/avatar-badge.ts
 * Docs: https://untitledui.com/react/components/avatar
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ../cx; all size/offset utilities → --space-* tokens
 *   (half-steps and sub-pixel px via calc); sub-caption badge font/line sizes
 *   stay raw px because no v2 token exists below `text-xs`; raw ring widths
 *   stay as arbitrary CSS because no v2 ring-width token exists.
 */
"use client";

import { createContext, useContext } from "react";
import { sortCx } from "../cx";

/**
 * The sizes a badge comes in. `xs` to `2xl` match the `Avatar` sizes, while `AvatarProfilePhoto`
 * uses `2xl`, `3xl` and `4xl` for its `sm`, `md` and `lg` sizes.
 */
export type AvatarBadgeSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";

/** The badge size of the surrounding avatar, which lets a badge match its avatar without a `size` of its own. */
export const AvatarBadgeSizeContext = createContext<AvatarBadgeSize | null>(null);

/** Resolves the size of a badge from its own `size`, then the avatar it is rendered in, then `md`. */
export const useAvatarBadgeSize = (size?: AvatarBadgeSize): AvatarBadgeSize => {
    const avatarSize = useContext(AvatarBadgeSizeContext);

    return size ?? avatarSize ?? "md";
};

/**
 * The size of each badge for every avatar size.
 *
 * The badges are not meant to share one size. The online indicator is smaller than the other badges,
 * and the count is as large as the verified tick. There is no company icon or count larger than `2xl`,
 * so profile photos reuse those.
 */
export const badgeSizes = sortCx({
    online: {
        xs: "size-[calc(var(--space-1)*1.5)]",
        sm: "size-[var(--space-2)]",
        md: "size-[calc(var(--space-2)+var(--space-1)/2)]",
        lg: "size-[var(--space-3)]",
        xl: "size-[calc(var(--space-3)+var(--space-1)/2)]",
        "2xl": "size-[var(--space-4)]",
        "3xl": "size-[calc(var(--space-4)+var(--space-1)/2)]",
        "4xl": "size-[var(--space-5)]",
    },
    verified: {
        xs: "size-[calc(var(--space-2)+var(--space-1)/2)]",
        sm: "size-[var(--space-3)]",
        md: "size-[calc(var(--space-3)+var(--space-1)/2)]",
        lg: "size-[var(--space-4)]",
        xl: "size-[calc(var(--space-4)+var(--space-1)/2)]",
        "2xl": "size-[var(--space-5)]",
        "3xl": "size-[var(--space-6)]",
        "4xl": "size-[var(--space-8)]",
    },
    company: {
        xs: "size-[var(--space-2)]",
        sm: "size-[var(--space-3)]",
        md: "size-[calc(var(--space-3)+var(--space-1)/2)]",
        lg: "size-[var(--space-4)]",
        xl: "size-[calc(var(--space-4)+var(--space-1)/2)]",
        "2xl": "size-[var(--space-5)] ring-[1.67px]",
        "3xl": "size-[var(--space-5)] ring-[1.67px]",
        "4xl": "size-[var(--space-5)] ring-[1.67px]",
    },
    count: {
        xs: "h-[calc(var(--space-2)+var(--space-1)/2)] min-w-[calc(var(--space-2)+var(--space-1)/2)] px-[calc(var(--space-1)/2)] text-[8px] leading-[9px]",
        sm: "h-[var(--space-3)] min-w-[var(--space-3)] px-[calc(var(--space-1)*0.75)] text-[9px] leading-[11px]",
        md: "h-[calc(var(--space-3)+var(--space-1)/2)] min-w-[calc(var(--space-3)+var(--space-1)/2)] px-[calc(var(--space-1)*0.75)] text-[10px] leading-[13px]",
        lg: "h-[var(--space-4)] min-w-[var(--space-4)] px-[calc(var(--space-1)*0.75)] text-[11px] leading-[15px]",
        xl: "h-[calc(var(--space-4)+var(--space-1)/2)] min-w-[calc(var(--space-4)+var(--space-1)/2)] px-[var(--space-1)] text-[length:var(--font-size-caption)] leading-[17px]",
        "2xl": "h-[var(--space-5)] min-w-[var(--space-5)] px-[var(--space-1)] text-[13px] leading-[19px]",
        "3xl": "h-[var(--space-5)] min-w-[var(--space-5)] px-[var(--space-1)] text-[13px] leading-[19px]",
        "4xl": "h-[var(--space-5)] min-w-[var(--space-5)] px-[var(--space-1)] text-[13px] leading-[19px]",
    },
});

/**
 * Where each badge sits on its avatar.
 *
 * These offsets are intentional and differ between badges on purpose, so keep them as they are
 * when changing a badge. The verified tick and the count both move 1px outwards on `xs`.
 */
export const badgePositions = sortCx({
    online: "right-0 bottom-0",
    verified: "right-0 bottom-0",
    verifiedXs: "-right-px -bottom-px",
    count: {
        xs: "-right-px -bottom-px",
        sm: "right-0 bottom-0",
        md: "right-0 bottom-0",
        lg: "right-0 bottom-0",
        xl: "right-0 bottom-0",
        "2xl": "right-0 bottom-0",
        "3xl": "right-0 bottom-0",
        "4xl": "right-0 bottom-0",
    },
    company: "-right-[calc(var(--space-1)/2)] -bottom-[calc(var(--space-1)/2)]",
    profilePhoto: {
        sm: "right-[calc(var(--space-1)/2)] bottom-[calc(var(--space-1)/2)]",
        md: "right-[var(--space-1)] bottom-[var(--space-1)]",
        lg: "right-[var(--space-2)] bottom-[var(--space-2)]",
    },
});
