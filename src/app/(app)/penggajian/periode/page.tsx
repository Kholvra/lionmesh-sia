import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { PeriodeScreen } from "@/modules/penggajian/periode/periode-screen";

export const instant = false;

type Props = { searchParams: Promise<{ pesan?: string }> };

export default async function PeriodePage({ searchParams }: Props) {
  const { pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "rekap_presensi") && !cekIzin(sesi.peran, "otorisasi_koreksi_periode")) {
    forbidden();
  }
  return <PeriodeScreen pesan={pesan} />;
}
