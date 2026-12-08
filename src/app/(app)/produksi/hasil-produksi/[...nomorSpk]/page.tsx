import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { spkDitemukan } from "@/modules/produksi/cek-spk";
import { CatatHasilSpkScreen } from "@/modules/produksi/hasil-produksi/detail-screen";
import { RiwayatHasilSpkScreen } from "@/modules/produksi/hasil-produksi/riwayat-screen";

type PageProps = {
  params: Promise<{ nomorSpk: string[] }>;
};

function parseHasilRoute(segments: string[]) {
  const isRiwayat = segments.length >= 2 && segments[segments.length - 1] === "riwayat";
  const rawNomor = (isRiwayat ? segments.slice(0, -1) : segments)
    .map(decodeURIComponent)
    .join("/");
  return { isRiwayat, rawNomor };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { nomorSpk } = await params;
  const { isRiwayat } = parseHasilRoute(nomorSpk);
  return {
    title: isRiwayat ? "Riwayat Hasil SPK" : "Catat Hasil SPK",
  };
}

export default async function HasilSpkPage({ params }: PageProps) {
  const { nomorSpk } = await params;
  const { isRiwayat, rawNomor } = parseHasilRoute(nomorSpk);
  if (!(await spkDitemukan(rawNomor))) notFound();
  return isRiwayat ? (
    <RiwayatHasilSpkScreen nomorSpk={rawNomor} />
  ) : (
    <CatatHasilSpkScreen nomorSpk={rawNomor} />
  );
}
