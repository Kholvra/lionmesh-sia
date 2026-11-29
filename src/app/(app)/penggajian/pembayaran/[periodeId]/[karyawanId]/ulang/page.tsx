import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { UlangTransferScreen } from "@/modules/penggajian/pembayaran/ulang-screen";

export const instant = false;

type Props = { params: Promise<{ periodeId: string; karyawanId: string }> };

export default async function UlangTransferPage({ params }: Props) {
  const { periodeId, karyawanId } = await params;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "bayar_gaji")) {
    forbidden();
  }
  return <UlangTransferScreen karyawanId={karyawanId} periodeId={periodeId} />;
}
