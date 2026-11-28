import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { KoreksiPresensiScreen } from "@/modules/penggajian/presensi/koreksi-screen";

export const instant = false;

export default async function KoreksiPresensiPage() {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "rekap_presensi")) {
    forbidden();
  }
  return <KoreksiPresensiScreen />;
}
