"use client";

/*
 * Provenance — Untitled UI React, Badges
 * Source: https://github.com/untitleduico/react/tree/main/components/base/badges
 * Docs:   https://www.untitledui.com/react/components/badges
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28; vanilla-ized 2026-11-29.
 *
 * Upstream source (components/base/badges/badges.tsx) is reproduced verbatim
 * for the three ported variants — Badge, BadgeWithDot, BadgeWithIcon —
 * including structure, props, spacing/padding/font sizes, radii, ring geometry,
 * shadow, addon sizes and leading/trailing padding rules. ONLY color values
 * are rewired to the SIA v2 tokens in src/app/globals.css:
 *  - utility-*-50 / 700 / 500 palettes → our status {bg, text} pairs
 *    (upstream error → danger, gray → neutral; brand/slate/sky/blue/indigo/
 *    purple/pink/orange have no status pair and are not exposed).
 *  - utility-*-200 ring → --border-subtle. GAP: no status-border token exists;
 *    the closest neutral ring token is used, so per-tone ring saturation from
 *    upstream is intentionally not reproduced (reported to tech lead).
 *  - modern bg-primary / text-secondary / ring-primary / shadow-xs →
 *    --bg-surface / --text-secondary / --border-subtle / --shadow-sm. The
 *    shadow geometry is identical; only its color comes from our token.
 *  - @untitledui/icons → injectable lucide-compatible components; upstream
 *    foundation Dot is reproduced inline (8px SVG, r=2.5) with currentColor
 *    rewired to our status text token.
 * Deliberate keeps (tech-lead invariants, not upstream):
 *  - children: string: every badge has a visible text label; dot/icons are
 *    aria-hidden decoration and status is never conveyed by color alone.
 *  - tone names (success/warning/danger/info/neutral) keep existing call sites;
 *    they map 1:1 to upstream palettes with error → danger, gray → neutral.
 * Not ported: flag, image, button, icon-only (BadgeIcon) variants (external
 * CDN assets, hover colors, and an icon-only badge would break the text rule).
 */

import type { ComponentType } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";
export type BadgeType = "pill-color" | "color" | "modern";
export type BadgeSize = "sm" | "md" | "lg";
/** Lucide icons are assignable to this shape. */
export type BadgeIconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean;
}>;

type BadgeSizes = Record<BadgeSize, string>;

const TYPE_CLASS: Record<BadgeType, string> = {
  "pill-color": "size-max flex items-center whitespace-nowrap rounded-full ring-1 ring-inset",
  color: "size-max flex items-center whitespace-nowrap rounded-md ring-1 ring-inset",
  modern: "size-max flex items-center whitespace-nowrap rounded-md ring-1 ring-inset shadow-[var(--shadow-sm)]",
};

const TONE_CLASS: Record<BadgeTone, string> = {
  success: "bg-[var(--status-success-bg)] text-[color:var(--status-success-text)] ring-[color:var(--border-subtle)]",
  warning: "bg-[var(--status-warning-bg)] text-[color:var(--status-warning-text)] ring-[color:var(--border-subtle)]",
  danger: "bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)] ring-[color:var(--border-subtle)]",
  info: "bg-[var(--status-info-bg)] text-[color:var(--status-info-text)] ring-[color:var(--border-subtle)]",
  neutral: "bg-[var(--status-neutral-bg)] text-[color:var(--status-neutral-text)] ring-[color:var(--border-subtle)]",
};

/* Upstream `modern` colors only addons; the surface itself is tone-independent. */
const MODERN_CLASS =
  "bg-[var(--bg-surface)] text-[color:var(--text-secondary)] ring-[color:var(--border-subtle)]";

const ADDON_CLASS: Record<BadgeTone, string> = {
  success: "text-[color:var(--status-success-text)]",
  warning: "text-[color:var(--status-warning-text)]",
  danger: "text-[color:var(--status-danger-text)]",
  info: "text-[color:var(--status-info-text)]",
  neutral: "text-[color:var(--status-neutral-text)]",
};

const PILL_SIZES: BadgeSizes = {
  sm: "py-0.5 px-2 text-xs font-medium",
  md: "py-0.5 px-2.5 text-sm font-medium",
  lg: "py-1 px-3 text-sm font-medium",
};

const BADGE_SIZES: BadgeSizes = {
  sm: "py-0.5 px-1.5 text-xs font-medium",
  md: "py-0.5 px-2 text-sm font-medium",
  lg: "py-1 px-2.5 text-sm font-medium rounded-lg",
};

const SIZE_CLASS: Record<BadgeType, BadgeSizes> = {
  "pill-color": PILL_SIZES,
  color: BADGE_SIZES,
  modern: BADGE_SIZES,
};

const PILL_DOT_SIZES: BadgeSizes = {
  sm: "gap-1 py-0.5 pl-1.5 pr-2 text-xs font-medium",
  md: "gap-1.5 py-0.5 pl-2 pr-2.5 text-sm font-medium",
  lg: "gap-1.5 py-1 pl-2.5 pr-3 text-sm font-medium",
};

const BADGE_DOT_SIZES: BadgeSizes = {
  sm: "gap-1 py-0.5 px-1.5 text-xs font-medium",
  md: "gap-1.5 py-0.5 px-2 text-sm font-medium",
  lg: "gap-1.5 py-1 px-2.5 text-sm font-medium rounded-lg",
};

const DOT_SIZE_CLASS: Record<BadgeType, BadgeSizes> = {
  "pill-color": PILL_DOT_SIZES,
  color: BADGE_DOT_SIZES,
  modern: BADGE_DOT_SIZES,
};

type IconPlacement = "leading" | "trailing";
type IconSizes = Record<BadgeSize, Record<IconPlacement, string>>;

const PILL_ICON_SIZES: IconSizes = {
  sm: {
    trailing: "gap-0.5 py-0.5 pl-2 pr-1.5 text-xs font-medium",
    leading: "gap-0.5 py-0.5 pr-2 pl-1.5 text-xs font-medium",
  },
  md: {
    trailing: "gap-1 py-0.5 pl-2.5 pr-2 text-sm font-medium",
    leading: "gap-1 py-0.5 pr-2.5 pl-2 text-sm font-medium",
  },
  lg: {
    trailing: "gap-1 py-1 pl-3 pr-2.5 text-sm font-medium",
    leading: "gap-1 py-1 pr-3 pl-2.5 text-sm font-medium",
  },
};

const BADGE_ICON_SIZES: IconSizes = {
  sm: {
    trailing: "gap-0.5 py-0.5 pl-2 pr-1.5 text-xs font-medium",
    leading: "gap-0.5 py-0.5 pr-2 pl-1.5 text-xs font-medium",
  },
  md: {
    trailing: "gap-1 py-0.5 pl-2 pr-1.5 text-sm font-medium",
    leading: "gap-1 py-0.5 pr-2 pl-1.5 text-sm font-medium",
  },
  lg: {
    trailing: "gap-1 py-1 pl-2.5 pr-2 text-sm font-medium rounded-lg",
    leading: "gap-1 py-1 pr-2.5 pl-2 text-sm font-medium rounded-lg",
  },
};

const ICON_SIZE_CLASS: Record<BadgeType, IconSizes> = {
  "pill-color": PILL_ICON_SIZES,
  color: BADGE_ICON_SIZES,
  modern: BADGE_ICON_SIZES,
};

function classes(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

function rootClass(
  type: BadgeType,
  color: BadgeTone,
  size: BadgeSize,
  className?: string,
): string {
  return classes(
    TYPE_CLASS[type],
    type === "modern" ? MODERN_CLASS : TONE_CLASS[color],
    SIZE_CLASS[type][size],
    className,
  );
}

/** Upstream @/components/foundations/dot-icon with size="sm"; colors come from currentColor. */
function BadgeDot({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={8}
      height={8}
      viewBox="0 0 8 8"
      fill="none"
      className={className}
    >
      <circle cx={4} cy={4} r={2.5} fill="currentColor" stroke="currentColor" />
    </svg>
  );
}

export type BadgeProps = {
  /** Visible text label; the status is never conveyed by color alone. */
  children: string;
  className?: string;
  /** Status tone. Defaults to `neutral` (upstream default was `gray`). */
  color?: BadgeTone;
  /** Controls the padding and font size of the badge; defaults to `md`. */
  size?: BadgeSize;
  /** `pill-color` (default), `color` (rounded rectangle), or `modern` (surface + border). */
  type?: BadgeType;
};

export function Badge({
  children,
  className,
  color = "neutral",
  size = "md",
  type = "pill-color",
}: BadgeProps) {
  return (
    <span className={rootClass(type, color, size, className)}>
      {children}
    </span>
  );
}

export type BadgeWithDotProps = BadgeProps;

export function BadgeWithDot({
  children,
  className,
  color = "neutral",
  size = "md",
  type = "pill-color",
}: BadgeWithDotProps) {
  return (
    <span
      className={classes(
        rootClass(type, color, size),
        DOT_SIZE_CLASS[type][size],
        className,
      )}
    >
      <BadgeDot className={ADDON_CLASS[color]} />
      {children}
    </span>
  );
}

export type BadgeWithIconProps = BadgeProps & {
  iconLeading?: BadgeIconComponent;
  iconTrailing?: BadgeIconComponent;
};

export function BadgeWithIcon({
  children,
  className,
  color = "neutral",
  iconLeading: IconLeading,
  iconTrailing: IconTrailing,
  size = "md",
  type = "pill-color",
}: BadgeWithIconProps) {
  const placement: IconPlacement = IconLeading ? "leading" : "trailing";
  const addonClass = classes(ADDON_CLASS[color], "size-3 stroke-3");

  return (
    <span
      className={classes(
        rootClass(type, color, size),
        ICON_SIZE_CLASS[type][size][placement],
        className,
      )}
    >
      {IconLeading && (
        <IconLeading aria-hidden={true} className={addonClass} />
      )}
      {children}
      {IconTrailing && (
        <IconTrailing aria-hidden={true} className={addonClass} />
      )}
    </span>
  );
}
