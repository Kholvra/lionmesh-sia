import { LemburDetailScreen } from "@/modules/penggajian/presensi/lembur-screens";
import { forbidden } from "next/navigation";

import { sesiPenggajian } from "@/modules/penggajian/akun/akun";
import { aksesPresensi } from "@/modules/penggajian/presensi/akses";

export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ pesan?: string }> };

export default async function LemburDetailPage({ params, searchParams }: Props) {
  const [{ id }, { pesan }] = await Promise.all([params, searchParams]);
  const sesi = await sesiPenggajian();
  if (!aksesPresensi(sesi).bolehMembaca) {
    forbidden();
  }
  return <LemburDetailScreen id={id} pesan={pesan} />;
}
