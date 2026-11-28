import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPayroll } from "@/modules/penggajian/payroll/akses";
import { TarifScreen } from "@/modules/penggajian/payroll/tarif-screen";

export const instant = false;

export default async function TarifPage() {
  const sesi = await sesiPenggajian();
  if (!aksesPayroll(sesi).rincian) {
    forbidden();
  }
  return <TarifScreen />;
}
