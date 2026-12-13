import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { cekIzin } from "@/lib/auth/permissions";
import type { SesiPenggajian } from "@/modules/penggajian/akun/akun";
import { gagalBaca, riwayatDokumen } from "@/modules/penggajian/periode/queries";
import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import type { Kehadiran, Lembur, Presensi } from "@/modules/penggajian/presensi/types";

/*
 * Recap from karyawan_rekap, presensi_aman and lembur_aman (migrations 0017,
 * 0018, 0060). HR and every Supervisor Lapangan read all employees (D-79);
 * NIK stays hidden from the Supervisor.
 */

export type RekapKaryawan = {
  id: string;
  nama: string;
  nik: string;
  departemenId: string;
  jumlah: Record<Kehadiran, number>;
  lemburMenit: number;
  nomorSpl: string[];
  /** Hadir rows without a clock-out: the recap cannot be saved with them. */
  belumLengkap: string[];
  tanpaEntri: boolean;
  presensi: Presensi[];
  lembur: Lembur[];
};

export type RekapDepartemen = {
  id: string;
  nama: string;
  karyawan: RekapKaryawan[];
};

export type AksesRekap = { bolehMembaca: boolean; hr: boolean };

type BarisKaryawan = {
  id: string;
  nama: string;
  nik: string | null;
  departemen_id: string;
  departemen: string;
  status: "AKTIF" | "NONAKTIF";
  tanggal_masuk: string;
  tanggal_keluar: string | null;
};

/** HR recaps; any Supervisor Lapangan validates the whole period (D-79). */
export function aksesRekap(sesi: SesiPenggajian): AksesRekap {
  const hr = cekIzin(sesi.peran, "rekap_presensi");
  return { bolehMembaca: hr || cekIzin(sesi.peran, "validasi_presensi"), hr };
}

/** Active at any point of the period: joined before it ends and left after it starts. */
function aktifDalamPeriode(k: BarisKaryawan, periode: PeriodeGaji): boolean {
  if (k.tanggal_masuk > periode.selesai) return false;
  if (k.tanggal_keluar && k.tanggal_keluar < periode.mulai) return false;
  return k.status === "AKTIF" || Boolean(k.tanggal_keluar);
}

async function muatEntri(
  supabase: SupabaseClient,
  periode: PeriodeGaji,
  denganRiwayat: boolean,
) {
  const [p, l] = await Promise.all([
    supabase
      .from("presensi_aman")
      .select("id, dokumen_id, status, karyawan_id, tanggal, kehadiran, jam_masuk, jam_pulang, keterangan, sumber, created_by, created_by_nama, created_at")
      .gte("tanggal", periode.mulai)
      .lte("tanggal", periode.selesai),
    supabase
      .from("lembur_aman")
      .select("id, dokumen_id, status, karyawan_id, tanggal, menit, nomor_spl, keterangan, sumber, created_by, created_by_nama, created_at")
      .gte("tanggal", periode.mulai)
      .lte("tanggal", periode.selesai),
  ]);
  if (p.error || l.error) gagalBaca(p.error ?? l.error);
  const riwayat = denganRiwayat
    ? await riwayatDokumen(supabase, [...p.data, ...l.data].map((row) => row.dokumen_id as string))
    : new Map();
  const presensi: Presensi[] = p.data.map((r) => ({
    id: r.id, karyawanId: r.karyawan_id, tanggal: r.tanggal, kehadiran: r.kehadiran, jamMasuk: r.jam_masuk, jamPulang: r.jam_pulang,
    ...(r.keterangan ? { keterangan: r.keterangan } : {}),
    status: r.status, sumber: r.sumber, pencatatProfileId: r.created_by ?? "impor", dicatatOleh: r.created_by_nama, dicatatPada: r.created_at,
    riwayat: riwayat.get(r.dokumen_id) ?? [],
  }));
  const lembur: Lembur[] = l.data.map((r) => ({
    id: r.id, karyawanId: r.karyawan_id, tanggal: r.tanggal, menit: r.menit, nomorSpl: r.nomor_spl, keterangan: r.keterangan,
    status: r.status, sumber: r.sumber, pencatatProfileId: r.created_by, pemohonProfileId: r.created_by,
    dicatatOleh: r.created_by_nama, dicatatPada: r.created_at, riwayat: riwayat.get(r.dokumen_id) ?? [],
  }));
  return { presensi, lembur };
}

function rekapKaryawan(k: BarisKaryawan, presensiSemua: Presensi[], lemburSemua: Lembur[]): RekapKaryawan {
  const presensi = presensiSemua.filter((row) => row.karyawanId === k.id).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const lembur = lemburSemua.filter((row) => row.karyawanId === k.id && row.status !== "DIBATALKAN");
  const jumlah = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPHA: 0, CUTI: 0 };
  for (const row of presensi) jumlah[row.kehadiran] += 1;
  return {
    id: k.id,
    nama: k.nama,
    nik: k.nik ?? "",
    departemenId: k.departemen_id,
    jumlah,
    lemburMenit: lembur.reduce((total, row) => total + row.menit, 0),
    nomorSpl: lembur.map((row) => row.nomorSpl),
    belumLengkap: presensi.filter((row) => row.kehadiran === "HADIR" && !row.jamPulang).map((row) => row.tanggal),
    tanpaEntri: presensi.length === 0,
    presensi,
    lembur,
  };
}

/** Departments with at least one active employee in the period (AC-11), as the session may see them. */
export async function getRekap(
  sesi: SesiPenggajian,
  periode: PeriodeGaji,
  denganRiwayat = false,
): Promise<RekapDepartemen[]> {
  const akses = aksesRekap(sesi);
  if (!akses.bolehMembaca) return [];
  const supabase = await createClient();
  const [k, entri] = await Promise.all([
    supabase
      .from("karyawan_rekap")
      .select("id, nama, nik, departemen_id, departemen, status, tanggal_masuk, tanggal_keluar")
      .returns<BarisKaryawan[]>(),
    muatEntri(supabase, periode, denganRiwayat),
  ]);
  if (k.error) gagalBaca(k.error);
  const aktif = k.data.filter((row) => aktifDalamPeriode(row, periode)).sort((a, b) => (a.nik ?? a.nama).localeCompare(b.nik ?? b.nama));
  const departemen = new Map<string, string>();
  for (const row of aktif) departemen.set(row.departemen_id, row.departemen);
  return [...departemen.entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([id, nama]) => ({
      id,
      nama,
      karyawan: aktif.filter((row) => row.departemen_id === id).map((row) => rekapKaryawan(row, entri.presensi, entri.lembur)),
    }));
}

export async function getRekapKaryawan(sesi: SesiPenggajian, periode: PeriodeGaji, karyawanId: string) {
  for (const dep of await getRekap(sesi, periode, true)) {
    const row = dep.karyawan.find((k) => k.id === karyawanId);
    if (row) return { departemen: dep, karyawan: row };
  }
  return null;
}
