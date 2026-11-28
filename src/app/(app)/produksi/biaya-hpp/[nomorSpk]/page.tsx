import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { spkDitemukan } from "@/modules/produksi/cek-spk";
import { DetailHppScreen } from "@/modules/produksi/kartu-jam-kerja/detail-hpp-screen";

export const metadata: Metadata = {
  title: "Rincian HPP Perintah Produksi — Lionmesh SIA",
  description: "Rincian kalkulasi HPP dan simulasi jurnal akuntansi biaya",
};

type PageProps = {
  params: Promise<{ nomorSpk: string }>;
};

export default async function DetailHppPage({ params }: PageProps) {
  const { nomorSpk } = await params;
  if (!(await spkDitemukan(nomorSpk))) notFound();
  return <DetailHppScreen nomorSpk={nomorSpk} />;
}
