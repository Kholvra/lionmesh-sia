import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { KembalikanPayrollScreen } from "@/modules/penggajian/payroll/kembalikan-screen";

export const instant = false;

type Props = { params: Promise<{ periodeId: string }> };

export default async function KembalikanPayrollPage({ params }: Props) {
  const { periodeId } = await params;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "periksa_payroll") && !cekIzin(sesi.peran, "setujui_payroll")) {
    forbidden();
  }
  return <KembalikanPayrollScreen periodeId={periodeId} />;
}
