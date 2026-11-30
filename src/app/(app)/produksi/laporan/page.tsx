import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { requireSesi } from "@/lib/auth/server";
import { tabLaporanProduksi } from "@/modules/produksi/auth/actor";
import { LaporanProduksiScreen } from "@/modules/produksi/laporan/screen";

export const metadata: Metadata = {
  title: "Laporan Produksi & Efisiensi — Produksi — Lionmesh SIA",
  description: "Laporan produksi, yield, efisiensi bahan, WIP, dan rekap persediaan",
};

export default async function LaporanProduksiPage() {
  const { profile } = await requireSesi();
  // A null tab means the role has none of the three report permissions.
  if (tabLaporanProduksi(profile.peran, "produksi") === null) {
    forbidden();
  }

  return <LaporanProduksiScreen peran={profile.peran} />;
}
