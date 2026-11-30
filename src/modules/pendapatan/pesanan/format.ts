import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatRupiah as formatRupiahCents } from "@/lib/format/money";

const POLA_RUPIAH = /^-?\d+(?:\.\d+)?$/;

/** Nilai rupiah bulat (sen nol) → sen untuk formatter uang bersama. */
export function rupiahKeCents(value: string | number | null | undefined): bigint {
  if (value === null || value === undefined || value === "") return BigInt(0);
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

export function formatRupiah(value: string | number | null | undefined): string {
  if (typeof value === "number" && Number.isNaN(value)) {
    return formatRupiahCents(BigInt(0));
  }
  return formatRupiahCents(rupiahKeCents(value));
}

export function formatAngka(value: string | number | null | undefined): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  if (Number.isNaN(num)) return "0";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTanggal(value: string | null | undefined): string {
  if (!value) return "—";
  return formatTanggalJakarta(value);
}

export function formatWaktu(value: string | null | undefined): string {
  if (!value) return "—";
  return formatTanggalWaktu(value);
}
