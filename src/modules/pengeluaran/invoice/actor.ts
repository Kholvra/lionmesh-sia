import { DAFTAR_PERAN, type Peran } from "@/lib/auth/types";

/** Human-readable role labels; the stored role keys remain unchanged. */
const LABEL_PERAN: Record<Peran, string> = {
  Penjualan: "Penjualan",
  Pengiriman: "Pengiriman",
  Gudang: "Gudang",
  Purchasing: "Pembelian",
  QC: "QC",
  Produksi: "Produksi",
  Accounting: "Akuntansi",
  Finance: "Keuangan",
  Manajemen: "Manajemen",
  Direksi: "Direksi",
  HR: "HR",
  "Supervisor Lapangan": "Supervisor Lapangan",
  Karyawan: "Karyawan",
};

export function labelAktor(peran: Peran | null | undefined): string {
  if (!peran || !DAFTAR_PERAN.includes(peran)) return "—";
  return LABEL_PERAN[peran];
}
