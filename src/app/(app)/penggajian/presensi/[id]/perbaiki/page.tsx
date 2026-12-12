import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { PerbaikiPresensiScreen } from "@/modules/penggajian/presensi/perbaiki-presensi-screen";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default async function PerbaikiPresensiPage({ params }: Props) {
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "rekap_presensi")) forbidden();
  const { id } = await params;
  return <PerbaikiPresensiScreen id={id} />;
}
