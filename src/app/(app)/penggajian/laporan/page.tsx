import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { LaporanPayrollScreen } from "@/modules/penggajian/laporan/laporan-screen";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function LaporanPayrollPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "lihat_laporan_payroll")) forbidden();
  return <LaporanPayrollScreen periodeId={periode} />;
}
