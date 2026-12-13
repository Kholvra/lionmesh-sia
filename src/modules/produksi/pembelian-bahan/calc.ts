export function parseTonInput(val: string): number {
  const cleaned = val.replace(/ton/gi, "").replace(",", ".").trim();
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : Number.NaN;
}

/** One tolerance for both the banner and the field message. */
export function jumlahMelebihiKekurangan(
  parsedTon: number,
  kekuranganTon: number,
): boolean {
  return parsedTon > kekuranganTon + 0.001;
}
