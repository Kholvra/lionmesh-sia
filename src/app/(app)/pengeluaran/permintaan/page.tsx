import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { PermintaanScreen } from "@/modules/pengeluaran/permintaan/screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Permintaan Pembelian",
};

export default async function PermintaanPage() {
  const { profile } = await requireSesi();
  if (
    !cekIzin(profile.peran, "lihat_permintaan_pembelian") &&
    !cekIzin(profile.peran, "lihat_permintaan_pembelian_sendiri")
  ) {
    forbidden();
  }

  return <PermintaanScreen profile={profile} />;
}
