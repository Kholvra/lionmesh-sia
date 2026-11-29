import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { SisaUtangLaporanScreen } from "@/modules/pengeluaran/laporan/sisa-utang-screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Sisa Utang per Invoice — Lionmesh SIA",
};

type Props = {
  searchParams: Promise<{
    pemasok?: string | string[];
    status?: string | string[];
    perTanggal?: string | string[];
  }>;
};

function satu(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : undefined;
}

export default async function LaporanSisaUtangPage({ searchParams }: Props) {
  const params = await searchParams;
  const { profile } = await requireSesi();

  return (
    <SisaUtangLaporanScreen
      pemasok={satu(params.pemasok)}
      status={satu(params.status)}
      perTanggal={satu(params.perTanggal)}
      profile={profile}
    />
  );
}
