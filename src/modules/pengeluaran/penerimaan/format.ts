import type { StatusOption } from "@/components/ui";
import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";

export const STATUS_PENERIMAAN: readonly StatusOption[] = [
  { value: "DITERIMA", label: "Dicatat, menunggu QC", tone: "warning" },
  { value: "QC_LULUS", label: "QC lulus", tone: "success" },
  { value: "QC_GAGAL", label: "QC gagal", tone: "danger" },
  { value: "DIBATALKAN", label: "Dibatalkan", tone: "neutral" },
];

/** Date+time in Asia/Jakarta, with the default "." hour separator. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

/** Date only in Asia/Jakarta. */
export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

export { formatQty, labelAksi } from "../permintaan/format";
