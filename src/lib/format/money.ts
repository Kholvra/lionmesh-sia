/**
 * Canonical formatter for whole-rupiah cents. Callers holding decimal rupiah
 * must convert to cents explicitly before passing a value here.
 */
import { kelompokkanRibuan } from "./number.ts";

const POLA_CENTS = /^-?\d+$/;

export function formatRupiah(cents: bigint | string): string {
  if (typeof cents === "string" && !POLA_CENTS.test(cents)) {
    throw new Error(`Nilai rupiah tidak valid: ${cents}`);
  }
  const nilai = typeof cents === "bigint" ? cents : BigInt(cents);
  if (nilai % BigInt(100) !== BigInt(0)) {
    throw new Error(`Nominal harus bulat tanpa sen: ${cents}`);
  }
  const negatif = nilai < BigInt(0);
  const utuh = kelompokkanRibuan((negatif ? -nilai : nilai) / BigInt(100));
  return `${negatif ? "-" : ""}Rp ${utuh},00`;
}

const SEN_PER_RUPIAH = BigInt(100);
const RUPIAH_PER_JUTA = BigInt(1_000_000);
/** One decimal of a juta: 100,000 rupiah expressed in cents. */
const LANGKAH_COMPACT_CENTS = (RUPIAH_PER_JUTA / BigInt(10)) * SEN_PER_RUPIAH;

function keCentsValid(cents: bigint | string): bigint {
  if (typeof cents === "string" && !POLA_CENTS.test(cents)) {
    throw new Error(`Nilai rupiah tidak valid: ${cents}`);
  }
  const nilai = typeof cents === "bigint" ? cents : BigInt(cents);
  if (nilai % SEN_PER_RUPIAH !== BigInt(0)) {
    throw new Error(`Nominal harus bulat tanpa sen: ${cents}`);
  }
  return nilai;
}

/** Negative sign style: inline diffs use a minus, ledgers use parentheses. */
export type RpNegativeStyle = "minus" | "ledger";

export interface FormatRpOptions {
  /**
   * Defaults to `"minus"` (`-Rp ...`). `"ledger"` yields `(Rp ...)`, the
   * convention documented for ledgers and financial reports in
   * `docs/design/DESIGN_TOKENS.md` §13 (Money / Negative).
   */
  readonly negatif?: RpNegativeStyle;
}

function tandaiNegatif(
  teks: string,
  nilai: bigint,
  gaya: RpNegativeStyle,
): string {
  if (nilai >= BigInt(0)) return teks;
  return gaya === "ledger" ? `(${teks})` : `-${teks}`;
}

/**
 * Compact summary amount in juta, e.g. `Rp 1,2 jt`. One rule for every value:
 * cents are rounded half-up to one decimal of a juta, the decimal separator is
 * a comma (id-ID), and a trailing zero decimal is omitted. Fractional cents
 * are rejected just like in `formatRupiah`; negative values use `"minus"`
 * unless `"ledger"` is requested.
 */
export function formatRpCompact(
  cents: bigint | string,
  options: FormatRpOptions = {},
): string {
  const nilai = keCentsValid(cents);
  const absolut = nilai < BigInt(0) ? -nilai : nilai;
  const setengahLangkah = LANGKAH_COMPACT_CENTS / BigInt(2);
  const desimalJuta = (absolut + setengahLangkah) / LANGKAH_COMPACT_CENTS;
  const jutaUtuh = desimalJuta / BigInt(10);
  const sisaDesimal = desimalJuta % BigInt(10);
  const angka =
    sisaDesimal === BigInt(0)
      ? kelompokkanRibuan(jutaUtuh)
      : `${kelompokkanRibuan(jutaUtuh)},${sisaDesimal}`;
  return tandaiNegatif(`Rp ${angka} jt`, nilai, options.negatif ?? "minus");
}

/**
 * Ledger/financial-report amount: negative values are wrapped in parentheses,
 * e.g. `(Rp 1.250.000,00)`. Pass `{ compact: true }` for `(Rp 1,2 jt)`.
 * Zero and positive values are unchanged apart from the parentheses rule.
 */
export function formatRpLedger(
  cents: bigint | string,
  options: { readonly compact?: boolean } = {},
): string {
  const nilai = keCentsValid(cents);
  if (options.compact) {
    return formatRpCompact(nilai, { negatif: "ledger" });
  }
  const absolut = nilai < BigInt(0) ? -nilai : nilai;
  return tandaiNegatif(formatRupiah(absolut), nilai, "ledger");
}
