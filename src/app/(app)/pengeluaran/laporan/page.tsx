import { forbidden, redirect } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";

/**
 * One menu entry, three report tabs. Send each role to the first report it may
 * read so Finance never lands on the purchase-only tab.
 */
export default async function LaporanPengeluaranIndexPage() {
  const { profile } = await requireSesi();

  if (cekIzin(profile.peran, "lihat_laporan_pembelian")) {
    redirect("/pengeluaran/laporan/pembelian");
  }
  if (cekIzin(profile.peran, "lihat_laporan_kas")) {
    redirect("/pengeluaran/laporan/pembayaran");
  }
  if (cekIzin(profile.peran, "lihat_invoice_pemasok")) {
    redirect("/pengeluaran/laporan/sisa-utang");
  }

  forbidden();
}
