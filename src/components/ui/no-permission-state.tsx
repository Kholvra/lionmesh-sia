import { LockKeyhole } from "lucide-react";

import type { StateVariant } from "@/components/ui/states";

export type NoPermissionStateProps = {
  /** The role that actually holds the permission; named in the default copy. */
  requiredRole: string;
  judul?: string;
  teks?: string;
  /** Who to ask for access; named in the default copy. */
  contact?: string;
  variant?: StateVariant;
};

const FRAME: Record<StateVariant, string> = {
  full: "min-h-[50vh] place-content-center",
  compact: "py-[var(--space-8)]",
  inline: "py-[var(--space-4)]",
};

/**
 * Inline denied read: quieter than the route-level 403 and keeps the rest of
 * the page available. No card, no action button; the sidebar is the way out.
 */
export function NoPermissionState({
  contact = "administrator",
  judul = "Akses ditolak",
  requiredRole,
  teks,
  variant = "compact",
}: NoPermissionStateProps) {
  return (
    <section
      aria-label={judul}
      className={`grid grid-cols-[auto_1fr] items-start gap-x-[var(--space-4)] gap-y-[var(--space-2)] border-y-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] ${FRAME[variant]}`}
      role="alert"
    >
      <span className="mt-[var(--space-1)] text-[color:var(--brand-600)]">
        <LockKeyhole aria-hidden="true" className="size-[var(--space-5)]" />
      </span>
      <div className="grid gap-[var(--space-2)]">
        <h1 className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-title)] leading-[var(--line-height-title)]">
          {judul}
        </h1>
        <p className="m-0 max-w-[65ch] text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]">
          {teks ??
            `Bagian ini hanya untuk ${requiredRole}. Hubungi ${contact} bila Anda membutuhkan akses.`}
        </p>
      </div>
    </section>
  );
}
