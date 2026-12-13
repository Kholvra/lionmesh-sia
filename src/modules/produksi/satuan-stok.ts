/**
 * Production requirement math is in tons, while inventory balances are stored
 * in each product's base unit. Convert at this single boundary so screens never
 * divide again and cannot double-convert.
 */
export function konversiStokKeTon(
  qty: number,
  satuanKode: string,
): number | null {
  if (!Number.isFinite(qty)) return null;
  switch (satuanKode.trim().toUpperCase()) {
    case "KG":
      return qty / 1000;
    case "TON":
      return qty;
    case "G":
    case "GRAM":
      return qty / 1_000_000;
    default:
      return null;
  }
}

export function konversiStokTeksKeTon(
  qty: string,
  satuanKode: string,
): number | null {
  return konversiStokKeTon(Number(qty), satuanKode);
}

/** Inverse of konversiStokKeTon: a ton input becomes the component base unit. */
export function konversiTonKeSatuanKomponen(
  ton: number,
  satuanKode: string,
): number | null {
  if (!Number.isFinite(ton)) return null;
  switch (satuanKode.trim().toUpperCase()) {
    case "KG":
      return ton * 1000;
    case "TON":
      return ton;
    case "G":
    case "GRAM":
      return ton * 1_000_000;
    default:
      return null;
  }
}

/** Decimal string accepted by the quantity schemas: at most 4 decimals. */
export function konversiTonKeQtySatuan(
  ton: number,
  satuanKode: string,
): string | null {
  const nilai = konversiTonKeSatuanKomponen(ton, satuanKode);
  return nilai === null ? null : String(Number(nilai.toFixed(4)));
}
