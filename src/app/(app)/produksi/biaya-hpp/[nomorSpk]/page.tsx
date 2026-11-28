import type { Metadata } from "next";
import { forbidden, notFound } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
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
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "lihat_kartu_jam_kerja")) {
    forbidden();
  }
  return <DetailHppScreen nomorSpk={nomorSpk} />;
}
