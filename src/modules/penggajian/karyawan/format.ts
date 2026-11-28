import {
  formatTanggal as formatTanggalLib,
  formatTanggalWaktu,
} from "../../../lib/format/date.ts";

/** `2026-11-02` → `02 Nov 2026`, in Asia/Jakarta via the shared formatter. */
export function formatTanggal(isoDate: string): string {
  return formatTanggalLib(isoDate);
}

/** ISO timestamp → `02 Nov 2026 14:30` in Asia/Jakarta (`:` punctuation). */
export function formatWaktu(isoTimestamp: string): string {
  return formatTanggalWaktu(isoTimestamp);
}

/** Today's calendar date in Asia/Jakarta as `YYYY-MM-DD`; a date key, not display copy. */
export function hariIniJakarta(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

/** Show only the last four digits of an account number. */
export function samarkanRekening(nomor: string): string {
  return nomor.length <= 4 ? nomor : `••••${nomor.slice(-4)}`;
}
