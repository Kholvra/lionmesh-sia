import { formatRupiah } from "@/lib/format/money";

/** Ledger amounts are decimal rupiah; the display is rounded to whole rupiah. */
export function formatUangPengeluaran(nilai: number): string {
  return formatRupiah(BigInt(Math.round(nilai)) * BigInt(100));
}

const LABEL_SUMBER: Readonly<Record<string, string>> = {
  PENERIMAAN_BARANG: "Penerimaan barang (QC lulus)",
  INVOICE_PEMASOK: "Invoice pemasok",
  PEMBAYARAN_PEMASOK: "Pembayaran pemasok",
  PEMBALIKAN: "Jurnal pembalik",
};

export function labelSumberPengeluaran(tipe: string): string {
  return LABEL_SUMBER[tipe] ?? tipe;
}
