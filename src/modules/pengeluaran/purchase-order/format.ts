import type { StatusOption } from "@/components/ui";
import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { STATUS_PERMINTAAN } from "../permintaan/format";

export const STATUS_PO: readonly StatusOption[] = [
  { value: "DITERBITKAN", label: "Diterbitkan", tone: "info" },
  { value: "DITERIMA_SEBAGIAN", label: "Diterima sebagian", tone: "warning" },
  { value: "DITERIMA", label: "Diterima", tone: "success" },
  { value: "DIBATALKAN", label: "Dibatalkan", tone: "neutral" },
];

/** The single permintaan status from which a PO may be issued. */
export const STATUS_PERMINTAAN_PO: readonly StatusOption[] = STATUS_PERMINTAAN.filter(
  (option) => option.value === "PEMASOK_DITETAPKAN",
);

// PO labels win for shared codes such as DITERBITKAN ("Diterbitkan" on a PO,
// "PO terbit" on a permintaan).
const LABEL_STATUS = new Map<string, string>(
  [...STATUS_PERMINTAAN, ...STATUS_PO].map((option) => [option.value, option.label]),
);

/** Friendly Indonesian label for any document status, never the raw code. */
export function labelStatusDokumen(status: string | null): string {
  if (!status) return "—";
  const label = LABEL_STATUS.get(status);
  if (label) return label;
  return status
    .toLowerCase()
    .split("_")
    .map((bagian) => (bagian.length > 0 ? bagian[0].toUpperCase() + bagian.slice(1) : bagian))
    .join(" ");
}

/** Date+time in Asia/Jakarta, with the default "." hour separator. */
export function formatTanggal(value: string | Date): string {
  return formatTanggalWaktu(value);
}

/** Date only in Asia/Jakarta. */
export function formatTanggalSingkat(value: string | Date): string {
  return formatTanggalJakarta(value);
}

export { formatQty, labelAksi } from "../permintaan/format";
