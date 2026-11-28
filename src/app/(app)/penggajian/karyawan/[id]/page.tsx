import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { firstParam } from "@/lib/first-param";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";
import { KaryawanDetailScreen } from "@/modules/penggajian/karyawan/detail-screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Detail karyawan — Lionmesh SIA",
};

export default async function DetailKaryawanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pesan?: string | string[] }>;
}) {
  const [{ id }, { pesan }] = await Promise.all([params, searchParams]);
  const akses = await aksesSesi();
  if (!akses.bolehMembaca) {
    forbidden();
  }
  return <KaryawanDetailScreen id={id} pesan={firstParam(pesan, { takeFirst: false })} />;
}
