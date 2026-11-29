import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { KartuJamKerjaScreen } from "@/modules/produksi/kartu-jam-kerja/screen";

export const metadata: Metadata = {
  title: "Kartu Jam Kerja & HPP — Produksi — Lionmesh SIA",
  description: "Pencatatan kartu jam kerja TKL dan kalkulasi HPP produk",
};

export default async function KartuJamKerjaPage() {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_kartu_jam_kerja")) {
    forbidden();
  }

  return <KartuJamKerjaScreen />;
}
