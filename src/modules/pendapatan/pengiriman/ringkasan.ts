export interface RingkasanSatuan {
  satuanKode: string;
  qty: number;
}

/** Shipping totals must never add different units into one "unit" number. */
export function ringkasanPerSatuan(
  items: readonly { qty: number; satuanKode: string }[],
): RingkasanSatuan[] {
  const total = new Map<string, number>();
  for (const item of items) {
    const kode = item.satuanKode.trim() || "unit";
    total.set(kode, (total.get(kode) ?? 0) + item.qty);
  }
  return [...total.entries()]
    .map(([satuanKode, qty]) => ({ satuanKode, qty }))
    .sort((a, b) => a.satuanKode.localeCompare(b.satuanKode, "id"));
}
