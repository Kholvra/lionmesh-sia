import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { SlipPenggantiScreen } from "@/modules/penggajian/slip/slip-screens";

export const instant = false;

type Props = { params: Promise<{ periodeId: string; karyawanId: string }> };

export default async function SlipPenggantiPage({ params }: Props) {
  const { periodeId, karyawanId } = await params;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "terbitkan_slip")) {
    forbidden();
  }
  return <SlipPenggantiScreen karyawanId={karyawanId} periodeId={periodeId} />;
}
