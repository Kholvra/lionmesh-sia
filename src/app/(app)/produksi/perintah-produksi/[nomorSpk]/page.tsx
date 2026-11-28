import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { spkDitemukan } from "@/modules/produksi/cek-spk";
import { DetailSpkScreen } from "@/modules/produksi/perintah-produksi/detail-screen";

export const metadata: Metadata = {
  title: "Detail SPK — Lionmesh SIA",
};

type PageProps = {
  params: Promise<{ nomorSpk: string }>;
};

export default async function DetailSpkPage({ params }: PageProps) {
  const { nomorSpk } = await params;
  if (!(await spkDitemukan(nomorSpk))) notFound();
  return <DetailSpkScreen nomorSpk={nomorSpk} />;
}
