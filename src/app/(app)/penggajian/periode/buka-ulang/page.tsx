import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { BukaUlangScreen } from "@/modules/penggajian/periode/buka-ulang-screen";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function BukaUlangPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "rekap_presensi")) {
    forbidden();
  }
  return <BukaUlangScreen periodeId={periode} />;
}
