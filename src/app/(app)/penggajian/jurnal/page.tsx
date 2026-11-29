import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { JurnalPayrollScreen } from "@/modules/penggajian/jurnal/jurnal-screen";
import { cekIzin } from "@/lib/auth";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function JurnalPayrollPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "jurnal_payroll")) forbidden();
  return <JurnalPayrollScreen periodeId={periode} />;
}
