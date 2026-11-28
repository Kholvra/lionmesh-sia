import { RincianGajiScreen } from "@/modules/penggajian/payroll/rincian-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPayroll } from "@/modules/penggajian/payroll/akses";

export const instant = false;

type Props = { params: Promise<{ periodeId: string; karyawanId: string }>; searchParams: Promise<{ pesan?: string }> };

export default async function RincianGajiPage({ params, searchParams }: Props) {
  const [{ periodeId, karyawanId }, { pesan }] = await Promise.all([params, searchParams]);
  const sesi = await sesiPenggajian();
  if (!aksesPayroll(sesi).rincian) {
    forbidden();
  }
  return <RincianGajiScreen karyawanId={karyawanId} periodeId={periodeId} pesan={pesan} />;
}
