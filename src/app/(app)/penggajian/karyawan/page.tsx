import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";
import { KaryawanListScreen } from "@/modules/penggajian/karyawan/list-screen";

export const instant = false;

export const metadata: Metadata = {
  title: "Data karyawan — Lionmesh SIA",
};

export default async function KaryawanPage() {
  const akses = await aksesSesi();
  if (!akses.bolehMembaca) {
    forbidden();
  }
  return <KaryawanListScreen />;
}
