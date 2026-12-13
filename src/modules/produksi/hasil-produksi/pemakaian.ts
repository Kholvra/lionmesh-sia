export interface PengeluaranPemakaian {
  id: string;
  sudahDikonfirmasi: boolean;
}

/**
 * Prefer an unconfirmed issue, but fall back to a confirmed one so a submit
 * that failed after confirmation can still resume and record the result.
 */
export function pilihPengeluaranAktif<T extends PengeluaranPemakaian>(
  daftar: readonly T[],
  selectedId: string,
): T | null {
  const belum = daftar.filter((item) => !item.sudahDikonfirmasi);
  return (
    belum.find((item) => item.id === selectedId) ??
    belum[0] ??
    daftar.find((item) => item.id === selectedId) ??
    daftar[0] ??
    null
  );
}

export function perluKonfirmasiPemakaian(
  pengeluaran: Pick<PengeluaranPemakaian, "sudahDikonfirmasi">,
): boolean {
  return !pengeluaran.sudahDikonfirmasi;
}
