import { SlipListScreen } from "@/modules/penggajian/slip/slip-screens";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { sesiPenggajian } from "@/modules/penggajian/akun/akun";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string }> };

export default async function SlipPage({ searchParams }: Props) {
  const { periode } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!cekIzin(sesi.peran, "terbitkan_slip")) {
    forbidden();
  }
  return <SlipListScreen periodeId={periode} />;
}
