import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";
import { AjukanLemburScreen } from "@/modules/penggajian/presensi/form-screens";

export const instant = false;

export default async function AjukanLemburPage() {
  const sesi = await sesiPenggajian();
  if (!aksesPresensi(sesi).bolehAjukanLembur) {
    forbidden();
  }
  return <AjukanLemburScreen />;
}
