import { PresensiScreen } from "@/modules/penggajian/presensi/presensi-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; pesan?: string }> };

export default async function PresensiPage({ searchParams }: Props) {
  const { periode, pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!aksesPresensi(sesi).bolehMembaca) {
    forbidden();
  }
  return <PresensiScreen periodeId={periode} pesan={pesan} />;
}
