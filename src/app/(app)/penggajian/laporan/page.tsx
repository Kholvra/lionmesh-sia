import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { LaporanPayrollScreen } from "@/modules/penggajian/jurnal/laporan-screen";
import { cekIzin } from "@/lib/auth";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; tab?: string }> };

export default async function LaporanPenggajianPage({ searchParams }: Props) {
  const { periode, tab } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "lihat_laporan_payroll")) forbidden();
  return <LaporanPayrollScreen periodeId={periode} tab={tab} />;
}
