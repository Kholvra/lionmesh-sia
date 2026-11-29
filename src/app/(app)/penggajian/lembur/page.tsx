import { LemburListScreen } from "@/modules/penggajian/presensi/lembur-screens";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function LemburPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!aksesPresensi(sesi).bolehMembaca) {
    forbidden();
  }
  return <LemburListScreen periodeId={periode} />;
}
