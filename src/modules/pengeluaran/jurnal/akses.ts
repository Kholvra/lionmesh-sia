import { cekIzin, MATRIKS_IZIN, type AksiDomain } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";

/** Read access follows the reports and the finance ledger, not a local list. */
const AKSI: readonly AksiDomain[] = [
  "lihat_laporan_pembelian",
  "lihat_laporan_kas",
  "lihat_invoice_pemasok",
  "lihat_laporan_keuangan",
];

export function bolehLihatJurnalPengeluaran(
  peran: Peran | null | undefined,
): boolean {
  return AKSI.some((aksi) => cekIzin(peran, aksi));
}

export function daftarPeranJurnalPengeluaran(): string {
  const daftar = new Set<string>();
  for (const aksi of AKSI) {
    for (const peran of MATRIKS_IZIN[aksi]) daftar.add(peran);
  }
  return [...daftar].join(", ");
}
