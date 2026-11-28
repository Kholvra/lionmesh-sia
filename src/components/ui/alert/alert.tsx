"use client";

/**
 * Provenance: adapted from coss ui Alert
 * (https://coss.com/ui/docs/components/alert; source:
 * https://github.com/cosscom/ui/blob/main/apps/ui/registry/default/ui/alert.tsx).
 * License: MIT, Copyright (c) 2025 coss.com and Origin UI
 * (https://github.com/cosscom/ui/blob/main/LICENSE). Retrieved 2026-11-28.
 *
 * Changed: replaced class-variance-authority (not a project dependency) with a
 * plain tone map; rewired every color/spacing/radius/motion value to the SIA v2
 * tokens in src/app/globals.css; mapped coss variants default/error/info/
 * success/warning to the SIA tones neutral/danger/info/success/warning;
 * replaced the hardcoded role="alert" with the app rule (danger => alert,
 * every other tone => status, explicit role still wins); added dismissible /
 * onDismiss / dismissLabel support with a token-styled close button.
 */

import { XIcon } from "lucide-react";
import type * as React from "react";

export function cn(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(" ");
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
  "relative grid w-full items-start",
  "gap-x-[var(--space-2)] gap-y-[var(--space-1)]",
  "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid px-[var(--space-4)] py-[var(--space-3)]",
  "text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]",
  "has-[>svg]:has-data-[slot=alert-action]:grid-cols-[var(--space-4)_1fr_auto] has-[>svg]:grid-cols-[var(--space-4)_1fr] has-data-[slot=alert-action]:grid-cols-[1fr_auto]",
  "[&>svg]:h-[var(--line-height-body-sm)] [&>svg]:w-[var(--space-4)]",
].join(" ");

const TONE_CLASS: Record<AlertTone, string> = {
  neutral:
    "border-[color:var(--status-neutral-bg)] bg-[var(--status-neutral-bg)] text-[color:var(--status-neutral-text)] [&>svg]:text-[color:var(--status-neutral-text)]",
  info: "border-[color:var(--status-info-bg)] bg-[var(--status-info-bg)] text-[color:var(--status-info-text)] [&>svg]:text-[color:var(--status-info-text)]",
  success:
    "border-[color:var(--status-success-bg)] bg-[var(--status-success-bg)] text-[color:var(--status-success-text)] [&>svg]:text-[color:var(--status-success-text)]",
  warning:
    "border-[color:var(--status-warning-bg)] bg-[var(--status-warning-bg)] text-[color:var(--status-warning-text)] [&>svg]:text-[color:var(--status-warning-text)]",
  danger:
    "border-[color:var(--status-danger-bg)] bg-[var(--status-danger-bg)] text-[color:var(--status-danger-text)] [&>svg]:text-[color:var(--status-danger-text)]",
};

const DISMISS_CLASS = [
  "absolute end-[var(--space-2)] top-[var(--space-2)] inline-grid h-[var(--control-height)] w-[var(--control-height)] place-items-center",
  "cursor-pointer rounded-[var(--radius-md)] border-0 bg-transparent text-[color:var(--text-secondary)]",
  "transition-colors duration-[var(--motion-fast)] ease-out",
  "hover:bg-[var(--bg-subtle)] hover:text-[color:var(--text-primary)]",
  "focus-visible:outline focus-visible:outline-[var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[var(--focus-ring-offset)]",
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
      className={cn(
        ROOT_CLASS,
        TONE_CLASS[resolved],
        dismissible ? "pe-[var(--space-8)]" : undefined,
        className,
      )}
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
          onClick={onDismiss}
          type="button"
        >
          <XIcon
            aria-hidden="true"
            className="h-[var(--space-4)] w-[var(--space-4)]"
          />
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
      className={cn("font-semibold [svg~&]:col-start-2", className)}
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
        "flex flex-col gap-[var(--space-2)] text-[color:var(--text-secondary)] [svg~&]:col-start-2",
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
        "flex gap-[var(--space-1)] max-sm:col-start-2 max-sm:mt-[var(--space-2)] sm:row-start-1 sm:row-end-3 sm:self-center",
        "sm:[[data-slot=alert-description]~&]:col-start-2 sm:[[data-slot=alert-title]~&]:col-start-2",
        "sm:[svg~&]:col-start-2 sm:[svg~[data-slot=alert-description]~&]:col-start-3 sm:[svg~[data-slot=alert-title]~&]:col-start-3",
        className,
      )}
      data-slot="alert-action"
      {...props}
    />
  );
}
