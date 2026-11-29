import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { JurnalPayrollScreen } from "@/modules/penggajian/jurnal/jurnal-screen";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; pesan?: string }> };

export default async function JurnalPayrollPage({ searchParams }: Props) {
  const { periode, pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "jurnal_payroll")) forbidden();
  return <JurnalPayrollScreen periodeId={periode} pesan={pesan} />;
}
