import { formatRupiah } from "@/lib/format/money";

/** Angka jurnal disimpan dalam rupiah desimal; tampilan dibulatkan ke rupiah utuh. */
export function formatUang(nilai: number): string {
  return formatRupiah(BigInt(Math.round(nilai)) * BigInt(100));
}

const LABEL_SUMBER: Readonly<Record<string, string>> = {
  PENGIRIMAN: "Pengiriman (HPP)",
  FAKTUR: "Faktur",
  PENERIMAAN: "Penerimaan",
  RETUR: "Retur",
  PEMBALIKAN: "Pembalik",
};

/** Kode sumber tetap dipakai sebagai nilai filter; hanya labelnya yang diterjemahkan. */
export function labelSumber(tipe: string): string {
  return LABEL_SUMBER[tipe] ?? tipe;
}
