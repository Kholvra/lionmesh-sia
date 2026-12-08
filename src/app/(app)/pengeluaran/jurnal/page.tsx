import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { JurnalPengeluaranScreen } from "@/modules/pengeluaran/jurnal/screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Jurnal Pengeluaran",
};

type Props = {
  searchParams: Promise<{
    sumber?: string | string[];
    q?: string | string[];
  }>;
};

function satu(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : undefined;
}

export default async function JurnalPengeluaranPage({ searchParams }: Props) {
  const params = await searchParams;
  const { profile } = await requireSesi();

  return (
    <JurnalPengeluaranScreen
      cari={satu(params.q)}
      profile={profile}
      sumberTipe={satu(params.sumber)}
    />
  );
}
