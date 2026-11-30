"use client";

/**
 * Provenance: compatibility layer for the app's own Notice and
 * ActionStateNotice (src/components/ui/notice.tsx and the local action-state
 * notice; local project code, no upstream license). Retrieved 2026-11-28.
 *
 * Vanilla rule (2026-11-29): the adopted coss ui Alert from ./alert.tsx is
 * upstream-verbatim except colors, so this wrapper adds no spacing, radius,
 * shadow or motion styles of its own. The legacy `variant` prop is kept for
 * call-site compatibility and exposed as `data-notice-variant`; the former
 * card/bordered decorations (extra margins, radius override, shadow-card,
 * animate-slide-down) and the title font override are removed. Tone aliases
 * (error/danger), Indonesian `nada` values and the danger => alert / otherwise
 * status role rule are preserved, as are dismissible/onDismiss and the
 * `title` / `judulGagal` / `judulSukses` props call sites depend on.
 */

import { Children, isValidElement, type ReactNode } from "react";

import { ErrorToast } from "@/components/ui/error-toast";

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

function resolveNoticeTone(
  tone: NoticeProps["tone"],
  nada: NoticeProps["nada"],
): AlertTone {
  if (nada === "bahaya") return "danger";
  if (tone === "danger" || tone === "error") return "danger";
  if (nada === "info") return "info";
  return tone ?? "info";
}
function textFromNode(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textFromNode).filter(Boolean).join(" ");
  if (isValidElement<{ children?: ReactNode }>(node)) return textFromNode(node.props.children);
  return Children.toArray(node).map(textFromNode).filter(Boolean).join(" ");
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

  if (severity === "danger") {
    return (
      <ErrorToast
        message={textFromNode(children) || "Permintaan tidak dapat diproses."}
        title={textFromNode(title) || "Terjadi kesalahan"}
      />
    );
  }

  return (
    <Alert
      className={cn(className)}
      data-notice-variant={variant}
      dismissible={dismissible}
      dismissLabel={dismissLabel}
      onDismiss={onDismiss}
      role="status"
      tone={severity}
    >
      {title === undefined ? null : <AlertTitle>{title}</AlertTitle>}
      {children === undefined || children === null ? null : (
        <div className="[&_p]:m-0">{children}</div>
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
  /** `inline` is plain; `banner` is retained as the bordered data variant. */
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
