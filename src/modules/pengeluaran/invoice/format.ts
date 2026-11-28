import type { BadgeTone } from "@/components/ui-adopt/badge/badge";

import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";

type StatusOption = { value: string; label: string; tone: BadgeTone };

export const STATUS_INVOICE: readonly StatusOption[] = [
  { value: "COCOK", label: "Cocok", tone: "success" },
  { value: "SELISIH", label: "Selisih", tone: "warning" },
  { value: "TERCATAT", label: "Utang tercatat", tone: "info" },
  { value: "DIBAYAR_SEBAGIAN", label: "Dibayar sebagian", tone: "warning" },
  { value: "LUNAS", label: "Lunas", tone: "success" },
  { value: "DIBATALKAN", label: "Dibatalkan", tone: "neutral" },
];

/** Badge lookup shared by the table and detail views; unknown statuses render nothing. */
export function statusInvoiceOption(status: string) {
  return STATUS_INVOICE.find((option) => option.value === status);
}

/** Default ":" time punctuation comes from `@/lib/format/date`. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

export { formatQty, labelAksi } from "../permintaan/format";
