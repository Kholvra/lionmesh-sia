import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { spkDitemukan } from "@/modules/produksi/cek-spk";
import { DetailSpkScreen } from "@/modules/produksi/perintah-produksi/detail-screen";

export const metadata: Metadata = {
  title: "Detail SPK",
};

type PageProps = {
  params: Promise<{ nomorSpk: string[] }>;
};

export default async function DetailSpkPage({ params }: PageProps) {
  const { nomorSpk } = await params;
  const rawNomor = nomorSpk.map(decodeURIComponent).join("/");
  if (!(await spkDitemukan(rawNomor))) notFound();
  return <DetailSpkScreen nomorSpk={rawNomor} />;
}
