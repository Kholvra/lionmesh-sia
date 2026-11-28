"use client";

/*
 * Provenance — Untitled UI React, Badges
 * Source: https://github.com/untitleduico/react/tree/main/components/base/badges
 * Docs:   https://www.untitledui.com/react/components/badges
 * License: MIT, Copyright (c) 2025 Untitled UI
 *          https://github.com/untitleduico/react/blob/main/LICENSE
 * Adopted: 2026-11-28
 *
 * Rewired from the upstream source:
 *  - 12 utility colour palettes → our five status pairs (bg + text):
 *    --status-success-bg/text, --status-warning-bg/text, --status-danger-bg/text,
 *    --status-info-bg/text, --status-neutral-bg/text. Upstream "error" → danger,
 *    "gray" → neutral; brand/slate/sky/blue/indigo/purple/pink/orange have no
 *    status pair and were dropped.
 *  - utility-*-200 inset ring dropped: no status-border token exists, so the
 *    status is carried by the bg+text pair (as in our current StatusBadge).
 *  - Utility padding/gap/font sizes → --space-*, --font-size-* and --line-height-*;
 *    radii → --radius-sm / --radius-full; dot → --badge-dot-size; "modern" surface
 *    → --bg-surface / --text-secondary / --border-subtle / --shadow-sm.
 *  - @untitledui/icons → injectable icon components compatible with lucide-react.
 *  - children narrowed to `string`: every badge renders a text label, and the
 *    dot / icons are aria-hidden decoration — status is never colour-only.
 *  - Not ported: flag, image, button, icon-only (BadgeIcon) variants (external
 *    CDN assets, hover colours, and an icon-only badge would break the text rule).
 */

import type { ComponentType } from "react";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";
export type BadgeType = "pill-color" | "color" | "modern";
export type BadgeSize = "sm" | "md" | "lg";
/** Lucide icons are assignable to this shape. */
export type BadgeIconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean;
}>;

const BASE = "inline-flex w-max items-center whitespace-nowrap font-medium";

const TYPE_CLASS: Record<BadgeType, string> = {
  "pill-color": "rounded-[var(--radius-full)]",
  color: "rounded-[var(--radius-sm)]",
  modern:
    "rounded-[var(--radius-sm)] bg-[var(--bg-surface)] text-[color:var(--text-secondary)] ring-[length:var(--border-width-default)] ring-inset ring-[color:var(--border-subtle)] shadow-[var(--shadow-sm)]",
};

const TONE_CLASS: Record<BadgeTone, string> = {
  success: "bg-[var(--status-success-bg)] text-[color:var(--status-success-text)]",
  warning: "bg-[var(--status-warning-bg)] text-[color:var(--status-warning-text)]",
  danger: "bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)]",
  info: "bg-[var(--status-info-bg)] text-[color:var(--status-info-text)]",
  neutral: "bg-[var(--status-neutral-bg)] text-[color:var(--status-neutral-text)]",
};

const DOT_CLASS: Record<BadgeTone, string> = {
  success: "bg-[color:var(--status-success-text)]",
  warning: "bg-[color:var(--status-warning-text)]",
  danger: "bg-[color:var(--status-danger-text)]",
  info: "bg-[color:var(--status-info-text)]",
  neutral: "bg-[color:var(--status-neutral-text)]",
};

const ICON_CLASS: Record<BadgeTone, string> = {
  success: "text-[color:var(--status-success-text)]",
  warning: "text-[color:var(--status-warning-text)]",
  danger: "text-[color:var(--status-danger-text)]",
  info: "text-[color:var(--status-info-text)]",
  neutral: "text-[color:var(--status-neutral-text)]",
};

/* `sm` is the compact-equivalent: identical density to the current StatusBadge. */
const SIZE_CLASS: Record<BadgeSize, string> = {
  sm: "gap-[var(--space-1)] px-[var(--space-2)] py-[var(--space-1)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]",
  md: "gap-[var(--space-1)] px-[var(--space-3)] py-[var(--space-1)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  lg: "gap-[var(--space-2)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]",
};

function classes(...parts: (string | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

function rootClass(
  type: BadgeType,
  color: BadgeTone,
  size: BadgeSize,
  className?: string,
): string {
  // Upstream `modern` is a surface treatment: the tone only colours addons.
  return classes(
    BASE,
    TYPE_CLASS[type],
    type === "modern" ? "" : TONE_CLASS[color],
    SIZE_CLASS[size],
    className,
  );
}

export type BadgeProps = {
  /** Visible text label; the status is never conveyed by colour alone. */
  children: string;
  className?: string;
  /** Status tone. Defaults to `neutral` (upstream default was `gray`). */
  color?: BadgeTone;
  /** `sm` matches the old compact badge; `md` is the default; `lg` is roomiest. */
  size?: BadgeSize;
  /** `pill-color` (default), `color` (4px rounded), or `modern` (surface + border). */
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
    <span className={rootClass(type, color, size, className)}>
      <span
        aria-hidden="true"
        className={classes(
          "size-[var(--badge-dot-size)] shrink-0 rounded-[var(--radius-full)]",
          DOT_CLASS[color],
        )}
      />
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
  const addonClass = classes(
    "size-[var(--space-3)] shrink-0",
    ICON_CLASS[color],
  );

  return (
    <span className={rootClass(type, color, size, className)}>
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
