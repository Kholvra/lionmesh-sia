import { PembayaranScreen } from "@/modules/penggajian/pembayaran/pembayaran-screen";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPembayaran } from "@/modules/penggajian/pembayaran/queries";

export const instant = false;

type Props = { searchParams: Promise<{ periode?: string; pesan?: string }> };

export default async function PembayaranPage({ searchParams }: Props) {
  const { periode, pesan } = await searchParams;
  const sesi = await sesiPenggajian();
  if (!aksesPembayaran(sesi).membaca) {
    forbidden();
  }
  return <PembayaranScreen periodeId={periode} pesan={pesan} />;
}
