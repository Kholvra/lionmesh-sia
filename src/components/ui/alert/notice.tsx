"use client";

/**
 * Provenance: compatibility layer for the app's own Notice and
 * ActionStateNotice (src/components/ui/notice.tsx and
 * src/components/ui/action-state-notice.tsx; local project code, no upstream
 * license). Retrieved 2026-11-28.
 *
 * Changed: renders the adopted coss ui Alert from ./alert.tsx instead of local
 * div/p markup; maps the legacy `tone` aliases (error/danger), Indonesian
 * `nada` values, and `variant` plain/bordered/card onto SIA tones, role rules,
 * and token classes; adds dismissible/onDismiss support. Prop names and
 * defaults are otherwise preserved so call sites only change their import.
 */

import type { ReactNode } from "react";

import {
  Alert,
  AlertTitle,
  cn,
  type AlertTone,
} from "./alert";

export type NoticeTone = "info" | "success" | "warning" | "error" | "neutral";
export type NoticeVariant = "plain" | "bordered" | "card";

export type NoticeProps = {
  children?: ReactNode;
  className?: string;
  /** Indonesian `nada` spelling used by the financial reports. */
  nada?: "info" | "bahaya";
  title?: ReactNode;
  tone?: NoticeTone | "danger";
  variant?: NoticeVariant;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
};

const NOTICE_VARIANT_CLASS: Record<NoticeVariant, string> = {
  plain: "border-transparent!",
  bordered: "mb-[var(--space-4)]",
  card: "mt-[var(--space-4)] rounded-[var(--radius-lg)] border-transparent! shadow-card animate-slide-down",
};

function resolveNoticeTone(
  tone: NoticeProps["tone"],
  nada: NoticeProps["nada"],
): AlertTone {
  if (nada === "bahaya") return "danger";
  if (tone === "danger" || tone === "error") return "danger";
  if (nada === "info") return "info";
  return tone ?? "info";
}

export function Notice({
  children,
  className,
  nada,
  title,
  tone,
  variant = "plain",
  dismissible = false,
  onDismiss,
  dismissLabel,
}: NoticeProps) {
  const severity = resolveNoticeTone(tone, nada);
  const bodyClass = [
    "[&_p]:m-0",
    variant === "plain" ? "text-[color:var(--text-primary)]" : "",
    variant === "plain" ? "" : "mt-[var(--space-1)]",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Alert
      className={cn(NOTICE_VARIANT_CLASS[variant], className)}
      dismissible={dismissible}
      dismissLabel={dismissLabel}
      onDismiss={onDismiss}
      role={severity === "danger" ? "alert" : "status"}
      tone={severity}
    >
      {title === undefined ? null : (
        <AlertTitle className="m-0 font-semibold">{title}</AlertTitle>
      )}
      {children === undefined || children === null ? null : (
        <div className={bodyClass}>{children}</div>
      )}
    </Alert>
  );
}

/**
 * Both `useActionState` shapes used in the app are accepted:
 * `status: "idle" | "error" | "success"` with an optional `message`, and
 * `ok: boolean` with a `message`. When both are present, `status` wins.
 * `idle` and a null/undefined state render nothing.
 */
export type ActionStateNoticeState = {
  message?: string;
  /** Accepted for structural compatibility; FormField renders field errors. */
  fieldErrors?: unknown;
} & (
  | { status: "idle" | "error" | "success"; ok?: boolean }
  | { ok: boolean; status?: "idle" | "error" | "success" }
);

export type ActionStateNoticeVariant = "inline" | "banner";

export type ActionStateNoticeProps = {
  state: ActionStateNoticeState | null | undefined;
  className?: string;
  /** Default: "Gagal". Pass "" to omit the title. */
  judulGagal?: string;
  /** Default: "Berhasil". Pass "" to omit the title. */
  judulSukses?: string;
  /** `inline` is plain; `banner` adds the bordered/spaced treatment. */
  variant?: ActionStateNoticeVariant;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
};

const ACTION_NOTICE_VARIANT: Record<
  ActionStateNoticeVariant,
  NoticeVariant
> = {
  inline: "plain",
  banner: "bordered",
};

export function ActionStateNotice({
  state,
  className,
  judulGagal = "Gagal",
  judulSukses = "Berhasil",
  variant = "inline",
  dismissible = false,
  onDismiss,
  dismissLabel,
}: ActionStateNoticeProps) {
  if (!state) return null;

  const hasil =
    state.status === "idle"
      ? null
      : state.status === "success" || state.status === "error"
        ? state.status
        : state.ok === true
          ? "success"
          : state.ok === false
            ? "error"
            : null;

  if (!hasil) return null;

  const gagal = hasil === "error";
  const judul = gagal ? judulGagal : judulSukses;

  return (
    <Notice
      className={className}
      dismissible={dismissible}
      dismissLabel={dismissLabel}
      onDismiss={onDismiss}
      title={judul || undefined}
      tone={gagal ? "danger" : "success"}
      variant={ACTION_NOTICE_VARIANT[variant]}
    >
      {state.message}
    </Notice>
  );
}
