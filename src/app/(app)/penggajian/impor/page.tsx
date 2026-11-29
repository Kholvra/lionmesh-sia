import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { ImporScreen } from "@/modules/penggajian/impor/impor-screens";

export const instant = false;

export default async function ImporPage() {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) {
    forbidden();
  }
  return <ImporScreen />;
}
