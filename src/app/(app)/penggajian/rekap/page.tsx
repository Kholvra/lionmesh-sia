import { RekapScreen } from "@/modules/penggajian/rekap/rekap-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; pesan?: string }> };

export default async function RekapPage({ searchParams }: Props) {
  const { periode, pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!(await aksesRekap(sesi)).bolehMembaca) {
    forbidden();
  }
  return <RekapScreen periodeId={periode} pesan={pesan} />;
}
