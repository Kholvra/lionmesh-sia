import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { PenjualanScreen } from "@/modules/pendapatan/laporan/penjualan-screen";

export const metadata: Metadata = {
  title: "Laporan Penjualan",
};

type PenjualanPageProps = {
  searchParams: Promise<{ dari?: string | string[]; sampai?: string | string[] }>;
};

export const instant = false;

export default async function LaporanPenjualanPage({
  searchParams,
}: PenjualanPageProps) {
  const params = await searchParams;
  const { profile } = await requireSesi();
  const dari = Array.isArray(params.dari) ? params.dari[0] : params.dari;
  const sampai = Array.isArray(params.sampai)
    ? params.sampai[0]
    : params.sampai;

  return <PenjualanScreen dari={dari} profile={profile} sampai={sampai} />;
}
