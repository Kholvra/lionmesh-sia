/**
 * Konversi tarif dari `konfigurasi_pajak.ppn_persen` (persen, mis. 11)
 * menjadi pecahan yang dipakai dokumen (0,11).
 */
export type TarifPpnParse =
  | { valid: true; nilai: number | null }
  | { valid: false; nilai: null };

export function parseTarifPpn(persen: unknown): TarifPpnParse {
  if (persen === null || persen === undefined) {
    return { valid: true, nilai: null };
  }

  const angka = Number(persen);
  if (!Number.isFinite(angka)) {
    return { valid: false, nilai: null };
  }

  return { valid: true, nilai: angka / 100 };
}
