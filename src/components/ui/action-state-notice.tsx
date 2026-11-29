import { Notice, type NoticeVariant } from "@/components/ui/notice";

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
};

const NOTICE_VARIANT: Record<ActionStateNoticeVariant, NoticeVariant> = {
  inline: "plain",
  banner: "bordered",
};

export function ActionStateNotice({
  state,
  className,
  judulGagal = "Gagal",
  judulSukses = "Berhasil",
  variant = "inline",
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
      title={judul || undefined}
      tone={gagal ? "error" : "success"}
      variant={NOTICE_VARIANT[variant]}
    >
      {state.message}
    </Notice>
  );
}
