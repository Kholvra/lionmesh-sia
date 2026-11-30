import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatRupiah as formatRupiahCents } from "@/lib/format/money";

/**
 * Data faktur menyimpan rupiah desimal; formatter uang kanonik menerima sen.
 * Desimal dibulatkan ke rupiah terdekat dan tidak pernah melempar.
 */
export function rupiahKeCents(
  amount: number | string | null | undefined,
): bigint {
  const angka = typeof amount === "number" ? amount : Number(amount ?? 0);
  if (!Number.isFinite(angka)) return BigInt(0);
  return BigInt(Math.round(angka)) * BigInt(100);
}

export function formatRupiah(
  amount: number | string | null | undefined,
): string {
  return formatRupiahCents(rupiahKeCents(amount));
}

export function formatAngka(val: number | string | null | undefined): string {
  const num = typeof val === "number" ? val : Number(val ?? 0);
  if (Number.isNaN(num)) return "0";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return "-";
  return formatTanggalJakarta(iso);
}

export function formatWaktu(iso: string | null | undefined): string {
  if (!iso) return "-";
  return formatTanggalWaktu(iso);
}

/** Tanggal hari ini menurut Asia/Jakarta untuk nilai awal kolom tanggal di UI. */
export function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}
