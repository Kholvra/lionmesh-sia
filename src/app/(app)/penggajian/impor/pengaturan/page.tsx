import { PengaturanImporScreen } from "@/modules/penggajian/impor/impor-screens";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";

export const instant = false;

type Props = { searchParams: Promise<{ pesan?: string }> };

export default async function PengaturanImporPage({ searchParams }: Props) {
  const { pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "baca_impor_presensi")) {
    forbidden();
  }
  return <PengaturanImporScreen pesan={pesan} />;
}
