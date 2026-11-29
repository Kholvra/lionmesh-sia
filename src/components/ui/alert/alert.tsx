"use client";

/**
 * Provenance: coss ui Alert (vanilla rule, 2026-11-29)
 * (https://coss.com/ui/docs/components/alert; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/alert.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Upstream is kept verbatim: structure, class literals (spacing, radius,
 * typography, icon sizing, grid recipe), behavior and props. Only color values
 * are rewired to SIA v2 tokens in src/app/globals.css. `cva` is replaced by a
 * local tone map; the registry `cn` (clsx + tailwind-merge) is restored now
 * that those dependencies are installed.
 *
 * Kept on top of upstream: SIA tone set (legacy coss default/error aliases)
 * with the app rule danger => role="alert", all other tones => role="status"
 * (explicit role still wins); dismissible/onDismiss/dismissLabel, whose button
 * occupies upstream's `data-slot=alert-action` grid cell instead of an
 * absolutely-positioned overlay. The close button uses no bespoke size,
 * spacing, radius, shadow or motion; its focus ring is upstream's glow recipe
 * recolored with our focus tokens. `tone` and `variant` remain aliases so
 * existing call sites keep working.
 */

import { XIcon } from "lucide-react";
import type * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(...inputs));
}

/** SIA v2 tone set; legacy coss names are accepted and normalized. */
export type AlertTone = "neutral" | "info" | "success" | "warning" | "danger";
export type AlertVariant = AlertTone | "default" | "error";

export type AlertProps = React.ComponentProps<"div"> & {
  /** SIA tone; `tone` takes precedence over the coss-compatible `variant`. */
  tone?: AlertVariant;
  /** coss-compatible alias for `tone`. */
  variant?: AlertVariant;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
};

const ROOT_CLASS = [
  "relative grid w-full items-start gap-x-2 gap-y-0.5 rounded-xl border px-3.5 py-3",
  "text-[color:var(--text-primary)] text-sm",
  "has-[>svg]:has-data-[slot=alert-action]:grid-cols-[calc(var(--spacing)*4)_1fr_auto] has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-data-[slot=alert-action]:grid-cols-[1fr_auto] has-[>svg]:gap-x-2",
  "[&>svg]:h-lh [&>svg]:w-4",
].join(" ");

/** Upstream variant colors, mapped to our tone tokens (no other changes). */
const TONE_CLASS: Record<AlertTone, string> = {
  neutral:
    "border-[color:var(--border-subtle)] bg-transparent dark:bg-[var(--status-neutral-bg)] [&>svg]:text-[color:var(--status-neutral-text)]",
  info: "border-[color:var(--status-info-bg)] bg-[var(--status-info-bg)] [&>svg]:text-[color:var(--status-info-text)]",
  success:
    "border-[color:var(--status-success-bg)] bg-[var(--status-success-bg)] [&>svg]:text-[color:var(--status-success-text)]",
  warning:
    "border-[color:var(--status-warning-bg)] bg-[var(--status-warning-bg)] [&>svg]:text-[color:var(--status-warning-text)]",
  danger:
    "border-[color:var(--status-danger-bg)] bg-[var(--status-danger-bg)] [&>svg]:text-[color:var(--status-danger-text)]",
};

const DISMISS_CLASS = [
  "cursor-pointer outline-none",
  "focus-visible:ring-[length:var(--focus-ring-width)] focus-visible:ring-[color:var(--border-focus)] focus-visible:ring-offset-[var(--focus-ring-offset)] focus-visible:ring-offset-[color:var(--bg-surface)]",
].join(" ");

export function resolveAlertTone(value: AlertVariant | undefined): AlertTone {
  if (value === "default") return "neutral";
  if (value === "error") return "danger";
  return value ?? "neutral";
}

export function Alert({
  children,
  className,
  dismissible = false,
  dismissLabel = "Dismiss",
  onDismiss,
  role,
  tone,
  variant,
  ...props
}: AlertProps): React.ReactElement {
  const resolved = resolveAlertTone(tone ?? variant);

  return (
    <div
      className={cn(ROOT_CLASS, TONE_CLASS[resolved], className)}
      data-slot="alert"
      data-tone={resolved}
      role={role ?? (resolved === "danger" ? "alert" : "status")}
      {...props}
    >
      {children}
      {dismissible && (
        <button
          aria-label={dismissLabel}
          className={DISMISS_CLASS}
          data-slot="alert-action"
          onClick={onDismiss}
          type="button"
        >
          <XIcon aria-hidden="true" className="h-lh w-4" />
        </button>
      )}
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("font-medium [svg~&]:col-start-2", className)}
      data-slot="alert-title"
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 text-[color:var(--text-muted)] [svg~&]:col-start-2",
        className,
      )}
      data-slot="alert-description"
      {...props}
    />
  );
}

export function AlertAction({
  className,
  ...props
}: React.ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "flex gap-1 max-sm:col-start-2 max-sm:mt-2 sm:row-start-1 sm:row-end-3 sm:self-center sm:[[data-slot=alert-description]~&]:col-start-2 sm:[[data-slot=alert-title]~&]:col-start-2 sm:[svg~&]:col-start-2 sm:[svg~[data-slot=alert-description]~&]:col-start-3 sm:[svg~[data-slot=alert-title]~&]:col-start-3",
        className,
      )}
      data-slot="alert-action"
      {...props}
    />
  );
}
