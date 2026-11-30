import { redirect } from "next/navigation";
import { connection } from "next/server";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";

export const instant = false;

export default async function PendapatanLaporanIndexPage() {
  await connection();
  const { profile } = await requireSesi();

  if (cekIzin(profile.peran, "lihat_laporan_penjualan")) {
    redirect("/pendapatan/laporan/penjualan");
  }
  if (cekIzin(profile.peran, "lihat_piutang")) {
    redirect("/pendapatan/laporan/piutang");
  }
  if (cekIzin(profile.peran, "lihat_laporan_kas")) {
    redirect("/pendapatan/laporan/kas");
  }
  redirect("/pendapatan");
}
