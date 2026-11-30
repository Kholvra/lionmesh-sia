import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";

export function formatAngka(val: number | string | null | undefined): string {
  const num = typeof val === "number" ? val : Number(val ?? 0);
  if (Number.isNaN(num)) return "0";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return formatTanggalJakarta(iso);
  } catch {
    return "-";
  }
}

export function formatWaktu(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return formatTanggalWaktu(iso);
  } catch {
    return "-";
  }
}

/** Tanggal hari ini di zona waktu Indonesia, untuk nilai awal kolom tanggal UI. */
export function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}
