/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/avatar/base-components/avatar-company-icon.tsx
 * Docs: https://untitledui.com/react/components/avatar
 * Adopted: 2026-11-28
 * Rewire: `@/utils/cx` → ../cx; rounded-full → --radius-full; brand surface →
 *   --brand-50; ring color → --bg-surface; raw ring width kept (no v2 token).
 */
"use client";

import { cx } from "../cx";
import { type AvatarBadgeSize, badgePositions, badgeSizes, useAvatarBadgeSize } from "./avatar-badge";

interface AvatarCompanyIconProps {
    /** The size of the avatar the icon belongs to. Inherited from the avatar when omitted. */
    size?: AvatarBadgeSize;
    src: string;
    alt?: string;
}

export const AvatarCompanyIcon = ({ src, alt, ...props }: AvatarCompanyIconProps) => {
    const size = useAvatarBadgeSize(props.size);

    return (
        <img
            src={src}
            alt={alt}
            className={cx("absolute rounded-[var(--radius-full)] bg-[var(--brand-50)] object-cover ring-[1.5px] ring-[color:var(--bg-surface)]", badgePositions.company, badgeSizes.company[size])}
        />
    );
};
