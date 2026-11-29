import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { firstParam } from "@/lib/first-param";
import { PermintaanScreen } from "@/modules/pengeluaran/permintaan/screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Permintaan Pembelian — Lionmesh SIA",
};

type Props = {
  searchParams: Promise<{
    permintaan?: string | string[];
    mode?: string | string[];
  }>;
};

export default async function PermintaanPage({ searchParams }: Props) {
  const params = await searchParams;
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_permintaan_pembelian") && !cekIzin(profile.peran, "lihat_permintaan_pembelian_sendiri")) {
    forbidden();
  }
  const rawId = firstParam(params.permintaan);
  const rawMode = firstParam(params.mode);

  return (
    <PermintaanScreen
      mode={rawMode === "baru" ? "baru" : undefined}
      permintaanId={rawId && rawId.length > 0 ? rawId : undefined}
      profile={profile}
    />
  );
}
