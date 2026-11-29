import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { KaryawanTambahScreen } from "@/modules/penggajian/karyawan/form-screens";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";

export const instant = false;

export const metadata: Metadata = {
  title: "Tambah karyawan — Lionmesh SIA",
};

export default async function TambahKaryawanPage() {
  const akses = await aksesSesi();
  if (!akses.bolehMengubah) {
    forbidden();
  }
  return <KaryawanTambahScreen />;
}
