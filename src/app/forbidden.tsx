import { NoPermissionState } from "@/components/ui/no-permission-state";

export default function Forbidden() {
  return (
    <main
      className="grid min-h-screen place-items-center bg-[var(--bg-app)] px-[var(--layout-page-gap)] py-[var(--space-8)]"
      id="konten"
    >
      <NoPermissionState
        requiredRole="peran yang berwenang"
        teks="Peran Anda tidak memiliki izin untuk halaman ini. Hubungi administrator bila akses ini dibutuhkan."
        variant="full"
      />
    </main>
  );
}
