import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { PerbaikiLemburScreen } from "@/modules/penggajian/rekap/perbaiki-lembur-screen";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default async function PerbaikiLemburPage({ params }: Props) {
  const { id } = await params;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "rekap_presensi")) {
    forbidden();
  }
  return <PerbaikiLemburScreen id={id} />;
}
