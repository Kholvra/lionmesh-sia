import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";

/** Gate baca jurnal mengikuti tiga izin yang sudah dipakai layar ini. */
export function bolehLihatJurnal(peran: Peran | null | undefined): boolean {
  return (
    cekIzin(peran, "lihat_piutang") ||
    cekIzin(peran, "lihat_laporan_kas") ||
    cekIzin(peran, "terbitkan_faktur")
  );
}

/** Daftar peran untuk pesan akses ditarik dari MATRIKS_IZIN, bukan daftar lokal. */
export function daftarPeranJurnal(): string {
  const daftar = new Set<string>([
    ...MATRIKS_IZIN.lihat_piutang,
    ...MATRIKS_IZIN.lihat_laporan_kas,
    ...MATRIKS_IZIN.terbitkan_faktur,
  ]);
  return [...daftar].join(", ");
}
