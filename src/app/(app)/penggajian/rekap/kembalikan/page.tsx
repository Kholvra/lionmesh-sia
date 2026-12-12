import { KembalikanRekapScreen } from "@/modules/penggajian/rekap/detail-screens";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function KembalikanRekapPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const akses = aksesRekap(await sesiPenggajian());
  if (akses.hr || !akses.bolehMembaca) {
    forbidden();
  }
  return <KembalikanRekapScreen periodeId={periode} />;
}
