import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";

/** Default "." time punctuation comes from `@/lib/format/date`. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

export { formatQty, labelAksi } from "../permintaan/format";
