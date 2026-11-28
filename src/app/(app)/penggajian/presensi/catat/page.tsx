import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";
import { CatatPresensiScreen } from "@/modules/penggajian/presensi/form-screens";

export const instant = false;

export default async function CatatPresensiPage() {
  const sesi = await sesiPenggajian();
  if (!aksesPresensi(sesi).bolehCatatAtasNama) {
    forbidden();
  }
  return <CatatPresensiScreen />;
}
