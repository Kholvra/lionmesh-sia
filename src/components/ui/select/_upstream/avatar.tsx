/**
 * Provenance: Adapted from Untitled UI (MIT, Copyright (c) 2025 Untitled UI).
 * Source: https://github.com/untitleduico/react/tree/main/components/base/avatar/avatar.tsx
 * Docs: https://untitledui.com/react/components/avatar
 * Adopted: 2026-11-28
 * Rewire: icon swap User01 → UserRound (lucide-react, same user silhouette);
 *   `@/utils/cx` → ./cx; sizes/paddings → --space-* tokens; radii → --radius-*
 *   tokens; quaternary/tertiary text → --text-muted / --text-secondary;
 *   tertiary surface → --bg-subtle; ring/focus → --border-* tokens;
 *   text sizes → --font-size-* / --line-height-* token pairs.
 *   ring-1 → ring-[length:var(--border-width-default)], outline-2 → outline-[length:var(--focus-ring-width)].
 */
"use client";

import { type FC, type ReactNode, useState } from "react";
import { UserRound } from "lucide-react";
import { cx } from "./cx";
import { AvatarBadgeSizeContext, AvatarCount, AvatarOnlineIndicator, VerifiedTick, badgePositions } from "./base-components";

export interface AvatarProps {
    /**
     * The dimensions of the avatar, which also scale the initials, placeholder icon and badges.
     */
    size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
    /**
     * The class name for the outer wrapper of the avatar.
     */
    className?: string;
    /**
     * The class name for the main child of the avatar.
     */
    contentClassName?: string;
    /**
     * The URL of the avatar image. Falls back to the initials, placeholder icon or placeholder if it is missing or fails to load.
     */
    src?: string | null;
    /**
     * The alternative text for the avatar image.
     */
    alt?: string;
    /**
     * Display an inner contrast border around the avatar image.
     */
    contrastBorder?: boolean;
    /**
     * Whether the avatar should be rounded.
     * @default true
     */
    rounded?: boolean;
    /**
     * Display an outer border around the avatar.
     */
    border?: boolean;
    /**
     * Display a badge (i.e. company logo). Badges such as `AvatarCompanyIcon` take their size from the avatar.
     */
    badge?: ReactNode;
    /**
     * Display a status indicator.
     */
    status?: "online" | "offline";
    /**
     * Display a verified tick icon.
     *
     * @default false
     */
    verified?: boolean;
    /**
     * Display a count badge.
     */
    count?: number;
    /**
     * The initials of the user to display if no image is available.
     */
    initials?: string;
    /**
     * An icon to display if no image is available.
     */
    placeholderIcon?: FC<{ className?: string }>;
    /**
     * A placeholder to display if no image is available.
     */
    placeholder?: ReactNode;

    /**
     * Whether the avatar should show a focus ring when the parent group is in focus.
     * For example, when the avatar is wrapped inside a link.
     *
     * @default false
     */
    focusable?: boolean;
}

const styles = {
    xs: { root: "size-[var(--space-6)]", rootWithBorder: "p-[calc(var(--space-1)/4)]", initials: "text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] font-semibold", icon: "size-[var(--space-4)]" },
    sm: { root: "size-[var(--space-8)]", rootWithBorder: "p-[calc(var(--space-1)/4)]", initials: "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] font-semibold", icon: "size-[var(--space-5)]" },
    md: { root: "size-[var(--space-10)]", rootWithBorder: "p-[calc(var(--space-1)/4)]", initials: "text-[length:var(--font-size-body)] leading-[var(--line-height-body)] font-semibold", icon: "size-[var(--space-6)]" },
    lg: { root: "size-[var(--space-12)]", rootWithBorder: "p-[calc(var(--space-1)*0.375)]", initials: "text-[length:var(--font-size-section)] leading-[var(--line-height-section)] font-semibold", icon: "size-[calc(var(--space-6)+var(--space-1))]" },
    xl: { root: "size-[calc(var(--space-16)-var(--space-2))]", rootWithBorder: "p-[calc(var(--space-1)/2)]", initials: "text-[length:var(--font-size-title)] leading-[var(--line-height-title)] font-semibold", icon: "size-[var(--space-8)]" },
    "2xl": { root: "size-[var(--space-16)]", rootWithBorder: "p-[calc(var(--space-1)/2)]", initials: "text-[length:var(--font-size-display)] leading-[var(--line-height-display)] font-semibold", icon: "size-[var(--space-8)]" },
};

export const Avatar = ({
    size = "md",
    src,
    alt,
    initials,
    placeholder,
    placeholderIcon: PlaceholderIcon,
    border,
    badge,
    status,
    verified,
    count,
    focusable = false,
    rounded = true,
    className,
    contentClassName,
}: AvatarProps) => {
    const [isFailed, setIsFailed] = useState(false);

    const canShowImage = src && !isFailed;

    const renderMainContent = () => {
        if (canShowImage) {
            return <img data-avatar-img className="size-full object-cover" src={src} alt={alt} onError={() => setIsFailed(true)} />;
        }

        if (initials) {
            return <span className={cx("text-[color:var(--text-muted)]", styles[size].initials)}>{initials}</span>;
        }

        if (PlaceholderIcon) {
            return <PlaceholderIcon className={cx("text-[color:var(--text-muted)]", styles[size].icon)} />;
        }

        return placeholder || <UserRound className={cx("text-[color:var(--text-muted)]", styles[size].icon)} />;
    };

    const renderBadgeContent = () => {
        if (status) {
            return <AvatarOnlineIndicator status={status} />;
        }

        if (verified) {
            return <VerifiedTick className={cx("absolute", badgePositions.verified, size === "xs" && badgePositions.verifiedXs)} />;
        }

        if (count) {
            return <AvatarCount count={count} />;
        }

        return badge;
    };

    return (
        <div
            data-avatar
            className={cx(
                "relative inline-flex shrink-0 rounded-[calc(var(--radius-md)-var(--space-1)/4)]",
                rounded && "rounded-[var(--radius-full)]",
                // Focus styles
                focusable && "outline-transparent group-focus-visible:outline-[length:var(--focus-ring-width)] group-focus-visible:outline-offset-2 group-focus-visible:outline-[color:var(--border-focus)]",
                border && "ring-[length:var(--border-width-default)] ring-[color:var(--border-subtle)]",
                border && styles[size].rootWithBorder,
                styles[size].root,
                className,
            )}
        >
            <div
                className={cx(
                    "relative inline-flex size-full shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] outline-[length:calc(var(--space-1)/8)] -outline-offset-[calc(var(--space-1)/8)] outline-[color:var(--ink-900)]/16 before:inset-[calc(var(--space-1)/8)]",
                    rounded && "rounded-[var(--radius-full)]",
                    canShowImage &&
                        size !== "xs" &&
                        "before:absolute before:inset-[calc(var(--space-1)/8)] before:rounded-[inherit] before:border before:border-[color:var(--text-on-brand)]/32 before:mask-[linear-gradient(to_bottom,black_0%,transparent_25%,transparent_75%,black_100%)]",
                    contentClassName,
                )}
            >
                {renderMainContent()}
            </div>
            <AvatarBadgeSizeContext.Provider value={size}>{renderBadgeContent()}</AvatarBadgeSizeContext.Provider>
        </div>
    );
};
