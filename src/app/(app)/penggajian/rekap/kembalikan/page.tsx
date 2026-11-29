import { KembalikanRekapScreen } from "@/modules/penggajian/rekap/detail-screens";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; departemen?: string }> };

export default async function KembalikanRekapPage({ searchParams }: Props) {
  const { periode, departemen } = await searchParams;
  const sesi = await sesiPenggajian();
  const akses = await aksesRekap(sesi);
  if (akses.hr || akses.departemenIds.length === 0) {
    forbidden();
  }
  return <KembalikanRekapScreen departemenId={departemen} periodeId={periode} />;
}
