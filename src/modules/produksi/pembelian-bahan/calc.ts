export function parseTonInput(val: string): number {
  const cleaned = val.replace(/ton/gi, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : Number.NaN;
}

/**
 * The form displays the shortfall with one decimal (`kekuranganText`), so that
 * rounded value is the ceiling — not the raw number. Comparing against the raw
 * value rejected the pre-filled default whenever the second decimal rounded up
 * (e.g. 482.29127 shown as "482,3 ton" but 482.3 > 482.29127).
 */
export function batasKekuranganTon(kekuranganTon: number): number {
  return Number(kekuranganTon.toFixed(1));
}

/** One tolerance for both the banner and the field message. */
export function jumlahMelebihiKekurangan(
  parsedTon: number,
  kekuranganTon: number,
): boolean {
  return parsedTon > batasKekuranganTon(kekuranganTon) + 0.001;
}
