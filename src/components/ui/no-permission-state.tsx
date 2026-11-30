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
 * One visual treatment for every denied read. It intentionally does not use
 * ErrorState: a denied role is a stable authorization state, not a transient
 * error to announce as a toast.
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
      className={`grid justify-items-start gap-[var(--space-3)] ${FRAME[variant]}`}
      role="alert"
    >
      <h1 className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]">
        {judul}
      </h1>
      <p className="m-0 max-w-[65ch] text-[color:var(--text-secondary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]">
        {teks ??
          `Bagian ini hanya untuk ${requiredRole}. Hubungi ${contact} bila Anda membutuhkan akses.`}
      </p>
    </section>
  );
}
