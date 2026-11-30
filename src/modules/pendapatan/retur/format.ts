import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatRupiah as formatRupiahCents } from "@/lib/format/money";

const POLA_RUPIAH = /^-?\d+(?:\.\d+)?$/;

/** Rupiah bulat → sen untuk formatter uang bersama. */
export function rupiahKeCents(value: string | number): bigint {
  const teks = typeof value === "number" ? String(value) : value;
  if (!POLA_RUPIAH.test(teks)) {
    throw new Error(`Nilai rupiah tidak valid: ${teks}`);
  }
  const negatif = teks.startsWith("-");
  const [bulatRaw, desimalRaw = ""] = (negatif ? teks.slice(1) : teks).split(".");
  if (/[1-9]/.test(desimalRaw)) {
    throw new Error(`Nominal harus bulat tanpa sen: ${teks}`);
  }
  const nilai = BigInt(bulatRaw) * BigInt(100);
  return negatif ? -nilai : nilai;
}

export function formatRupiah(value: number): string {
  const bulat = Number.isFinite(value) ? Math.round(value) : 0;
  return formatRupiahCents(rupiahKeCents(bulat));
}

export function formatAngka(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 4,
  }).format(value);
}

export function formatTanggal(dateStr: string): string {
  if (!dateStr) return "-";
  return formatTanggalJakarta(dateStr);
}

export function formatWaktu(isoStr: string): string {
  if (!isoStr) return "-";
  return formatTanggalWaktu(isoStr);
}
