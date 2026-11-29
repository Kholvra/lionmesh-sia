import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { PembayaranLaporanScreen } from "@/modules/pengeluaran/laporan/pembayaran-screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Pembayaran Pemasok — Lionmesh SIA",
};

type Props = {
  searchParams: Promise<{
    dari?: string | string[];
    sampai?: string | string[];
    pemasok?: string | string[];
  }>;
};

function satu(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : undefined;
}

export default async function LaporanPembayaranPage({ searchParams }: Props) {
  const params = await searchParams;
  const { profile } = await requireSesi();

  return (
    <PembayaranLaporanScreen
      dari={satu(params.dari)}
      sampai={satu(params.sampai)}
      pemasok={satu(params.pemasok)}
      profile={profile}
    />
  );
}
