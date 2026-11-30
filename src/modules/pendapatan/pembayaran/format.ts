import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatRupiah as formatRupiahCents } from "@/lib/format/money";

/** Membulatkan rupiah lalu menyatakannya dalam sen bulat untuk formatter umum. */
export function rupiahKeCents(
  amount: number | string | null | undefined,
): bigint {
  if (amount === null || amount === undefined || amount === "") return BigInt(0);
  const angka =
    typeof amount === "number"
      ? amount
      : Number(amount.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(angka)) return BigInt(0);
  return BigInt(Math.round(angka)) * BigInt(100);
}

export function formatRupiah(
  amount: number | string | null | undefined,
): string {
  return formatRupiahCents(rupiahKeCents(amount));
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

/** Tanggal hari ini menurut zona waktu Asia/Jakarta (YYYY-MM-DD). */
export function hariIniJakarta(): string {
  const bagian = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).formatToParts(new Date());
  const ambil = (jenis: string): string =>
    bagian.find((item) => item.type === jenis)?.value ?? "";
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}`;
}

