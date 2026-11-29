import { RiwayatRekapScreen } from "@/modules/penggajian/rekap/riwayat-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function RiwayatRekapPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!(await aksesRekap(sesi)).bolehMembaca) {
    forbidden();
  }
  return <RiwayatRekapScreen periodeId={periode} />;
}
