/** PR-007: shared rules for the production report filters and indicators. */

export const PESAN_PERIODE_TERBALIK =
  "Periode awal tidak boleh setelah periode akhir.";
export const PESAN_INDIKATOR_KOSONG =
  "Belum ada data untuk menghitung indikator ini.";
export const PESAN_DATA_BELUM_LENGKAP =
  "Angka belum lengkap untuk periode ini. Laporan belum bisa ditampilkan.";

/** Periods are YYYY-MM; "semua" means no lower/upper bound. */
export function validasiRentangPeriode(
  awal: string,
  akhir: string,
): string | null {
  if (awal === "semua" || akhir === "semua") return null;
  return awal > akhir ? PESAN_PERIODE_TERBALIK : null;
}

export function dalamRentangPeriode(
  tanggal: string,
  awal: string,
  akhir: string,
): boolean {
  const bulan = tanggal.slice(0, 7);
  return (
    (awal === "semua" || bulan >= awal) &&
    (akhir === "semua" || bulan <= akhir)
  );
}

/** A zero divisor has no ratio to display, so show the prescribed message. */
export function teksIndikator(nilai: number | null): string {
  return nilai === null ? PESAN_INDIKATOR_KOSONG : `${nilai}%`;
}
