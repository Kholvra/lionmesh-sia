/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/avatar/base-components/avatar-count.tsx
 * Docs: https://untitledui.com/react/components/avatar
 * Adopted: 2026-11-28
 * Rewire: colors only → globals.css v2 tokens; upstream structure, spacing, radii,
 *          shadows, motion and behavior kept verbatim; lucide icon swaps and local
 *          import paths only; provenance header added.
 */
"use client";

import { cx } from "../cx";
import { type AvatarBadgeSize, badgePositions, badgeSizes, useAvatarBadgeSize } from "./avatar-badge";

interface AvatarCountProps {
    /** The number shown in the badge. */
    count: number;
    /** The size of the avatar the count belongs to. Inherited from the avatar when omitted. */
    size?: AvatarBadgeSize;
    className?: string;
}

export const AvatarCount = ({ count, className, ...props }: AvatarCountProps) => {
    const size = useAvatarBadgeSize(props.size);

    return (
        <div className={cx("absolute p-px", badgePositions.count[size], className)}>
            <div className={cx("flex items-center justify-center rounded-full bg-[var(--status-danger-text)] text-center font-bold text-[color:var(--text-on-brand)]", badgeSizes.count[size])}>
                {count}
            </div>
        </div>
    );
};
