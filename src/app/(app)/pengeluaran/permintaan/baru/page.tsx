import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { PermintaanScreen } from "@/modules/pengeluaran/permintaan/screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Tambah Permintaan Pembelian",
};

export default async function PermintaanBaruPage() {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "ajukan_pr")) {
    forbidden();
  }

  return <PermintaanScreen mode="baru" profile={profile} />;
}
