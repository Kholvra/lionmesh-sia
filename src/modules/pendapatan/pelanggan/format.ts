import type { StatusOption } from "@/components/ui/badge";
import {
  formatTanggal as formatTanggalJakarta,
  formatTanggalWaktu,
} from "@/lib/format/date";
import { formatRupiah as formatRupiahCents } from "@/lib/format/money";

const POLA_RUPIAH = /^-?\d+(?:\.\d+)?$/;

export const STATUS_PELANGGAN_OPTIONS: readonly StatusOption[] = [
  { value: "aktif", label: "Aktif", tone: "success" },
  { value: "nonaktif", label: "Nonaktif", tone: "neutral" },
];

/** Nilai rupiah bulat (sen nol) → sen untuk formatter uang bersama. */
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

export function formatRupiah(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return formatRupiahCents(BigInt(0));
  }
  if (typeof value === "number" && Number.isNaN(value)) {
    return formatRupiahCents(BigInt(0));
  }
  return formatRupiahCents(rupiahKeCents(value));
}

export function formatTermin(hari: number | null | undefined): string {
  if (hari === null || hari === undefined) return "30 hari";
  return `${hari} hari`;
}

/** Tanggal lokal Asia/Jakarta melalui formatter bersama. */
export function formatTanggal(isoString: string | null | undefined): string {
  if (!isoString) return "-";
  return formatTanggalJakarta(isoString);
}

export function formatWaktu(isoString: string | null | undefined): string {
  if (!isoString) return "-";
  return formatTanggalWaktu(isoString);
}
