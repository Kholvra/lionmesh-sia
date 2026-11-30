import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { PerintahProduksiScreen } from "@/modules/produksi/perintah-produksi/screen";

export const metadata: Metadata = {
  title: "Perintah Produksi — Lionmesh SIA",
};

export default async function PerintahProduksiPage() {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_perintah_produksi")) forbidden();
  return <PerintahProduksiScreen />;
}
