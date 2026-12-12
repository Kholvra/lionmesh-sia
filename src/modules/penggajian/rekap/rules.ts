import { formatTanggal } from "@/lib/format/date";
import { labelStatusPeriode } from "@/modules/penggajian/periode/rules";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import type { RekapDepartemen } from "@/modules/penggajian/rekap/queries";

/** AC-08: no automatic Alpha; every active employee needs an entry, every Hadir a clock-out. */
export function validateSimpanRekap(periode: PeriodeGaji, rekap: readonly RekapDepartemen[]): string | null {
  if (periode.status !== "TERBUKA") {
    return `Rekap ${periode.nama} tidak bisa disimpan: periode berstatus ${labelStatusPeriode(periode.status)}.`;
  }
  const semua = rekap.flatMap((dep) => dep.karyawan);
  const kosong = semua.filter((k) => k.tanpaEntri);
  if (kosong.length > 0) {
    const daftar = kosong.map((k) => `${k.nama}${k.nik ? ` (NIK ${k.nik})` : ""}`).join(", ");
    return `Rekap ditolak: ${daftar} belum punya entri presensi. Nilai kehadiran wajib diisi; tidak ada Alpha yang dibuat otomatis.`;
  }
  const belum = semua.filter((k) => k.belumLengkap.length > 0);
  if (belum.length > 0) {
    const daftar = belum.map((k) => `${k.nama} (${k.belumLengkap.map(formatTanggal).join(", ")})`).join("; ");
    return `Rekap ditolak: presensi Hadir tanpa jam pulang untuk ${daftar}.`;
  }
  return null;
}

/** AC-02, AC-09: one decision for the whole period, never by someone who recorded any of its rows (D-79). */
export function validateValidasi(
  periode: PeriodeGaji,
  rekap: readonly RekapDepartemen[],
  profileId: string,
): string | null {
  if (periode.status !== "REKAP") {
    return `Validasi hanya untuk periode berstatus Rekap; ${periode.nama} berstatus ${labelStatusPeriode(periode.status)}.`;
  }
  const dicatatSendiri = rekap.some((dep) => dep.karyawan.some((k) =>
    [...k.presensi, ...k.lembur].some((row) => row.pencatatProfileId === profileId),
  ));
  if (dicatatSendiri) return "Validasi ditolak: pencatat presensi tidak boleh memvalidasi presensi yang dicatatnya sendiri.";
  return null;
}
