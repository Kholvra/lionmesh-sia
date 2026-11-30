import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { HasilProduksiScreen } from "@/modules/produksi/hasil-produksi/screen";

export const metadata: Metadata = {
  title: "Hasil Produksi — Lionmesh SIA",
};

export default async function HasilProduksiPage() {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_perintah_produksi")) forbidden();
  return <HasilProduksiScreen />;
}
