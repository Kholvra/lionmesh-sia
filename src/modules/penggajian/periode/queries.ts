import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { OtorisasiKoreksi, PeriodeGaji, StatusPeriode, ValidasiDepartemen } from "@/modules/penggajian/periode/types";
import type { RiwayatStatus } from "@/modules/penggajian/shared/riwayat";

/*
 * Periods come from periode_gaji_status (migration 0017); status lives in core
 * dokumen and its history in riwayat_penggajian. Authorizations are visible to
 * HR and Manajemen only; other roles get an empty list from the database.
 */

type BarisPeriode = {
  id: string;
  dokumen_id: string;
  nama: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: StatusPeriode;
  putaran_rekap: number;
};

type BarisValidasi = {
  periode_gaji_id: string;
  departemen_id: string;
  putaran_rekap: number;
  created_by: string;
  created_by_nama: string;
  created_at: string;
};

type BarisRiwayat = { id: string; dokumen_id: string; dari: string | null; ke: string; oleh: string; pada: string; alasan: string | null };

type BarisOtorisasi = {
  id: string;
  periode_gaji_id: string;
  alasan: string;
  created_by_nama: string;
  created_at: string;
  dipakai_at: string | null;
};

const UKURAN_BATCH_DOKUMEN = 100;
const UKURAN_HALAMAN_RIWAYAT = 1000;

export function gagalBaca(error: { message: string } | null): never {
  throw new Error(`Data penggajian gagal dimuat: ${error?.message ?? "tanpa keterangan"}`);
}

export function keRiwayat(row: BarisRiwayat): RiwayatStatus {
  return { id: row.id, dari: row.dari, ke: row.ke, oleh: row.oleh, pada: row.pada, ...(row.alasan ? { alasan: row.alasan } : {}) };
}

/** History rows for the given documents, oldest first, keyed by dokumen_id. */
export async function riwayatDokumen(client: SupabaseClient, dokumenIds: string[]): Promise<Map<string, RiwayatStatus[]>> {
  const peta = new Map<string, RiwayatStatus[]>();
  const unik = [...new Set(dokumenIds)];
  // PostgREST encodes .in() IDs in the URL and caps rows per response.
  for (let i = 0; i < unik.length; i += UKURAN_BATCH_DOKUMEN) {
    const batch = unik.slice(i, i + UKURAN_BATCH_DOKUMEN);
    let offset = 0;
    let total = 0;
    do {
      const { data, error, count } = await client
        .from("riwayat_penggajian")
        .select("id, dokumen_id, dari, ke, oleh, pada, alasan", offset === 0 ? { count: "exact" } : undefined)
        .in("dokumen_id", batch)
        .order("pada")
        .order("id")
        .range(offset, offset + UKURAN_HALAMAN_RIWAYAT - 1)
        .returns<BarisRiwayat[]>();
      if (error) gagalBaca(error);
      if (offset === 0) {
        if (count === null) gagalBaca({ message: "Jumlah riwayat tidak tersedia." });
        total = count;
      }
      if (data.length === 0 && offset < total) gagalBaca({ message: "Riwayat tidak dapat dimuat lengkap. Silakan coba lagi." });
      for (const row of data) {
        const riwayat = peta.get(row.dokumen_id);
        if (riwayat) riwayat.push(keRiwayat(row));
        else peta.set(row.dokumen_id, [keRiwayat(row)]);
      }
      offset += data.length;
    } while (offset < total);
  }
  return peta;
}

/** All periods, oldest first. */
export async function semuaPeriode(client?: SupabaseClient): Promise<PeriodeGaji[]> {
  const supabase = client ?? (await createClient());
  const [p, o, v] = await Promise.all([
    supabase
      .from("periode_gaji_status")
      .select("id, dokumen_id, nama, tanggal_mulai, tanggal_selesai, status, putaran_rekap")
      .order("tanggal_mulai")
      .returns<BarisPeriode[]>(),
    supabase
      .from("otorisasi_koreksi_aman")
      .select("id, periode_gaji_id, alasan, created_by_nama, created_at, dipakai_at")
      .order("created_at")
      .returns<BarisOtorisasi[]>(),
    supabase
      .from("validasi_departemen_aman")
      .select("periode_gaji_id, departemen_id, putaran_rekap, created_by, created_by_nama, created_at")
      .returns<BarisValidasi[]>(),
  ]);
  if (p.error || o.error || v.error) gagalBaca(p.error ?? o.error ?? v.error);
  const riwayat = await riwayatDokumen(supabase, p.data.map((row) => row.dokumen_id));
  return p.data.map((row) => {
    const riwayatPeriode = riwayat.get(row.dokumen_id) ?? [];
    // Only while the latest status change is a Supervisor return.
    const terakhir = [...riwayatPeriode].reverse().find((r) => r.dari !== r.ke);
    const kembali = terakhir?.dari === "REKAP" && terakhir.ke === "TERBUKA" && terakhir.alasan?.startsWith("Dikembalikan") ? terakhir : undefined;
    return {
    id: row.id,
    nama: row.nama,
    mulai: row.tanggal_mulai,
    selesai: row.tanggal_selesai,
    status: row.status,
    riwayat: riwayatPeriode,
    validasi: v.data
      .filter((x) => x.periode_gaji_id === row.id && x.putaran_rekap === row.putaran_rekap)
      .map((x): ValidasiDepartemen => ({ departemenId: x.departemen_id, oleh: x.created_by_nama, profileId: x.created_by, pada: x.created_at })),
    pengembalian: kembali
      ? {
          departemen: /^Dikembalikan ([^:]*):/.exec(kembali.alasan ?? "")?.[1] ?? "",
          alasan: kembali.alasan?.replace(/^Dikembalikan [^:]*: /, "") ?? "",
          oleh: kembali.oleh,
          pada: kembali.pada,
        }
      : null,
    otorisasi: o.data
      .filter((x) => x.periode_gaji_id === row.id)
      .map((x): OtorisasiKoreksi => ({ id: x.id, alasan: x.alasan, oleh: x.created_by_nama, pada: x.created_at, dipakaiPada: x.dipakai_at })),
    };
  });
}

export async function listPeriodeTerbaru(client?: SupabaseClient): Promise<PeriodeGaji[]> {
  return (await semuaPeriode(client)).reverse();
}

export function periodeUntukTanggal(periode: readonly PeriodeGaji[], tanggal: string): PeriodeGaji | undefined {
  return periode.find((row) => tanggal >= row.mulai && tanggal <= row.selesai);
}
