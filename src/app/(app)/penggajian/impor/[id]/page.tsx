import { HasilImporScreen } from "@/modules/penggajian/impor/impor-screens";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

export default async function HasilImporPage({ params }: Props) {
  const { id } = await params;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) {
    forbidden();
  }
  return <HasilImporScreen id={id} />;
}
