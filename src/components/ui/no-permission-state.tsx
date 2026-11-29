import {
  ErrorState,
  type StateVariant,
} from "@/components/ui/states";

export type NoPermissionStateProps = {
  /** The role that actually holds the permission; named in the default copy. */
  requiredRole: string;
  judul?: string;
  teks?: string;
  /** Who to ask for access; named in the default copy. */
  contact?: string;
  variant?: StateVariant;
};

/**
 * No-permission follows DESIGN_TOKENS §13: explain the role needed and what
 * to do next, with no action button. Composes ErrorState so the states family
 * keeps one visual treatment.
 */
export function NoPermissionState({
  contact = "administrator",
  judul = "Akses ditolak",
  requiredRole,
  teks,
  variant = "compact",
}: NoPermissionStateProps) {
  return (
    <ErrorState
      judul={judul}
      teks={
        teks ??
        `Bagian ini hanya untuk ${requiredRole}. Hubungi ${contact} bila Anda membutuhkan akses.`
      }
      variant={variant}
    />
  );
}
