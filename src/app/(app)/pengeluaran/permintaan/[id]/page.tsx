import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { PermintaanScreen } from "@/modules/pengeluaran/permintaan/screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Detail Permintaan Pembelian",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PermintaanDetailPage({ params }: Props) {
  const { id } = await params;
  const { profile } = await requireSesi();
  if (
    !cekIzin(profile.peran, "lihat_permintaan_pembelian") &&
    !cekIzin(profile.peran, "lihat_permintaan_pembelian_sendiri")
  ) {
    forbidden();
  }

  return <PermintaanScreen permintaanId={id} profile={profile} />;
}
