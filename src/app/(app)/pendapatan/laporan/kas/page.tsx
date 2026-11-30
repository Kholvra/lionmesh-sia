import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { KasScreen } from "@/modules/pendapatan/laporan/kas-screen";

export const metadata: Metadata = {
  title: "Laporan Penerimaan Kas",
};

type KasPageProps = {
  searchParams: Promise<{ dari?: string | string[]; sampai?: string | string[] }>;
};

export const instant = false;

export default async function LaporanKasPage({ searchParams }: KasPageProps) {
  const params = await searchParams;
  const { profile } = await requireSesi();
  const dari = Array.isArray(params.dari) ? params.dari[0] : params.dari;
  const sampai = Array.isArray(params.sampai)
    ? params.sampai[0]
    : params.sampai;

  return <KasScreen dari={dari} profile={profile} sampai={sampai} />;
}
