import { NoPermissionState } from "@/components/ui/no-permission-state";

export default function AppForbidden() {
  return (
    <NoPermissionState
      requiredRole="peran yang berwenang"
      teks="Peran Anda tidak memiliki izin untuk halaman ini. Hubungi administrator bila akses ini dibutuhkan."
    />
  );
}
