import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { spkDitemukan } from "@/modules/produksi/cek-spk";
import { RiwayatHasilSpkScreen } from "@/modules/produksi/hasil-produksi/riwayat-screen";

export const metadata: Metadata = {
  title: "Riwayat Hasil SPK — Lionmesh SIA",
};

type PageProps = {
  params: Promise<{ nomorSpk: string }>;
};

export default async function RiwayatHasilSpkPage({ params }: PageProps) {
  const { nomorSpk } = await params;
  if (!(await spkDitemukan(nomorSpk))) notFound();
  return <RiwayatHasilSpkScreen nomorSpk={nomorSpk} />;
}
