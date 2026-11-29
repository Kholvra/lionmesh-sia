import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import { KaryawanUbahScreen } from "@/modules/penggajian/karyawan/form-screens";
import { aksesSesi } from "@/modules/penggajian/karyawan/sesi";

export const instant = false;

export const metadata: Metadata = {
  title: "Ubah data karyawan — Lionmesh SIA",
};

export default async function UbahKaryawanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const akses = await aksesSesi();
  if (!akses.bolehMengubah) {
    forbidden();
  }
  return <KaryawanUbahScreen id={id} />;
}
