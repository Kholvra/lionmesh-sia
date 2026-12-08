import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { JurnalPengeluaranDetailScreen } from "@/modules/pengeluaran/jurnal/detail-screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Detail Jurnal Pengeluaran",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function JurnalPengeluaranDetailPage({ params }: Props) {
  const { id } = await params;
  const { profile } = await requireSesi();

  return <JurnalPengeluaranDetailScreen id={id} profile={profile} />;
}
