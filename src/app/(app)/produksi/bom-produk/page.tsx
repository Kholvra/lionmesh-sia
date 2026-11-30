import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { BomProdukScreen } from "@/modules/produksi/bom-produk/screen";

export const metadata: Metadata = {
  title: "BOM Produk — Lionmesh SIA",
};

export default async function BomProdukPage() {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_bom")) forbidden();
  return <BomProdukScreen />;
}
