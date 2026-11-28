import type { StatusOption } from "@/components/ui";
import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";

export const STATUS_INVOICE: readonly StatusOption[] = [
  { value: "COCOK", label: "Cocok", tone: "success" },
  { value: "SELISIH", label: "Selisih", tone: "warning" },
  { value: "TERCATAT", label: "Utang tercatat", tone: "info" },
  { value: "DIBAYAR_SEBAGIAN", label: "Dibayar sebagian", tone: "warning" },
  { value: "LUNAS", label: "Lunas", tone: "success" },
  { value: "DIBATALKAN", label: "Dibatalkan", tone: "neutral" },
];

/** Default "." time punctuation comes from `@/lib/format/date`. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

export { formatQty, labelAksi } from "../permintaan/format";
