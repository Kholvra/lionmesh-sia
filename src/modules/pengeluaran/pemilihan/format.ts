import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatDesimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "../pemasok/format";

/** Default ":" time punctuation comes from `@/lib/format/date`. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

const SEN_NOL = /^-?\d+\.00$/;

/**
 * Comparison prices are numeric(18,2) and a qty × harga line can carry cents,
 * while the canonical formatter only accepts whole rupiah. Keep its output for
 * whole amounts and render the cents only when the amount has them.
 */
export function formatRupiahPembanding(nilai: string): string {
  if (!nilai.includes(".") || SEN_NOL.test(nilai)) {
    return formatRupiah(rupiahKeCents(nilai));
  }
  const negatif = nilai.startsWith("-");
  const teks = `Rp ${formatDesimal(negatif ? nilai.slice(1) : nilai, 2)}`;
  return negatif ? `-${teks}` : teks;
}

export { formatQty, labelAksi } from "../permintaan/format";
