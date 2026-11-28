import { RekapKaryawanScreen } from "@/modules/penggajian/rekap/detail-screens";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesRekap } from "@/modules/penggajian/rekap/queries";

export const instant = false;

type Props = { params: Promise<{ karyawanId: string }>; searchParams: Promise<{ periode?: string }> };

export default async function RekapKaryawanPage({ params, searchParams }: Props) {
  const [{ karyawanId }, { periode }] = await Promise.all([params, searchParams]);
  const sesi = await sesiPenggajian();
  if (!(await aksesRekap(sesi)).bolehMembaca) {
    forbidden();
  }
  return <RekapKaryawanScreen karyawanId={karyawanId} periodeId={periode} />;
}
