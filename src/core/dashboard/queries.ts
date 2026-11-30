import type { SupabaseClient } from "@supabase/supabase-js";

import { listRiwayatStatus } from "@/core/dokumen/queries";
import { getDokumenExecutionContext } from "@/core/dokumen/server";
import { DAFTAR_PERAN, type Peran } from "@/lib/auth/types";
import { cekIzin } from "@/lib/auth/permissions";
import { isRecord } from "@/lib/validation";
import { readAllPages } from "./pagination";

import {
  hitungKartu,
  sumberPerSiklus,
  susunAntrean,
  tindakanSiklus,
  SIKLUS_PER_TIPE,
} from "./antrean";
import type {
  AturanApprovalAntrean,
  DokumenMenunggu,
  PersetujuanTercatat,
  RingkasanDashboard,
  TindakanAntrean,
} from "./types";

export interface DataDashboard {
  ringkasan: RingkasanDashboard;
  error: string | null;
}

const PESAN_GAGAL =
  "Ringkasan tindakan gagal dimuat. Sumber data tidak dapat dibaca.";

function gagal(tipeTerdaftar: readonly string[], message = PESAN_GAGAL): DataDashboard {
  const sumber = sumberPerSiklus(tipeTerdaftar, true);
  return {
    ringkasan: {
      antrean: [],
      kartu: hitungKartu([], sumber),
      tanpaSiklus: 0,
    },
    error: message,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isPeran(value: unknown): value is Peran {
  return (
    typeof value === "string" && (DAFTAR_PERAN as readonly string[]).includes(value)
  );
}

function parseSnapshot(value: unknown): AturanApprovalAntrean[] {
  if (!Array.isArray(value)) return [];

  const hasil: AturanApprovalAntrean[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const level = item.level;
    if (typeof level !== "number" || !Number.isInteger(level) || level < 1) {
      continue;
    }
    if (!isPeran(item.peran)) continue;
    hasil.push({ level, peran: item.peran });
  }
  return hasil.sort((kiri, kanan) => kiri.level - kanan.level);
}

interface JenisDokumenRingkas {
  nama: string;
  perluApproval: boolean;
  statusMenungguApproval: string | null;
}

async function ambilJenis(
  supabase: SupabaseClient,
): Promise<{
  daftar: Map<string, JenisDokumenRingkas>;
  tipeTerdaftar: string[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from("jenis_dokumen")
    .select("tipe,nama,perlu_approval,status_menunggu_approval");

  if (error) {
    return { daftar: new Map(), tipeTerdaftar: [], error: error.message };
  }

  const daftar = new Map<string, JenisDokumenRingkas>();
  const tipeTerdaftar: string[] = [];

  for (const row of (data ?? []) as unknown[]) {
    if (!isRecord(row)) continue;
    const tipe = asString(row.tipe);
    if (!tipe) continue;
    daftar.set(tipe, {
      nama: asString(row.nama) || tipe,
      perluApproval: row.perlu_approval === true,
      statusMenungguApproval:
        typeof row.status_menunggu_approval === "string"
          ? row.status_menunggu_approval
          : null,
    });
    tipeTerdaftar.push(tipe);
  }

  return { daftar, tipeTerdaftar, error: null };
}

async function ambilDokumen(
  supabase: SupabaseClient,
  statusMenunggu: readonly string[],
  jenis: Map<string, JenisDokumenRingkas>,
): Promise<{ daftar: DokumenMenunggu[]; error: string | null }> {
  if (statusMenunggu.length === 0) {
    return { daftar: [], error: null };
  }

  const { data, error } = await readAllPages((from, to) => supabase
    .from("dokumen")
    .select(
      "id,tipe,nomor,status,pembuat_id,approval_snapshot,siklus_approval,updated_at",
    )
    .in("status", [...statusMenunggu])
    .order("updated_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to));

  if (error) {
    return { daftar: [], error };
  }

  const daftar: DokumenMenunggu[] = [];
  for (const row of (data ?? []) as unknown[]) {
    if (!isRecord(row)) continue;
    const tipe = asString(row.tipe);
    const detail = jenis.get(tipe);
    if (!detail?.perluApproval) continue;

    daftar.push({
      id: asString(row.id),
      tipe,
      nomor: asString(row.nomor),
      status: asString(row.status),
      pembuatId: asString(row.pembuat_id),
      namaJenis: detail.nama,
      perluApproval: detail.perluApproval,
      statusMenungguApproval: detail.statusMenungguApproval,
      approvalSnapshot: parseSnapshot(row.approval_snapshot),
      siklusApproval:
        typeof row.siklus_approval === "number" ? row.siklus_approval : 0,
      mulaiMenunggu: asString(row.updated_at),
    });
  }

  return { daftar, error: null };
}

async function ambilPersetujuan(
  supabase: SupabaseClient,
  dokumenIds: readonly string[],
): Promise<{ daftar: PersetujuanTercatat[]; error: string | null }> {
  if (dokumenIds.length === 0) {
    return { daftar: [], error: null };
  }

  const hasil = await Promise.all(
    dokumenIds.map((dokumenId) => listRiwayatStatus(supabase, dokumenId)),
  );

  const daftar: PersetujuanTercatat[] = [];
  for (const result of hasil) {
    if (!result.ok) return { daftar: [], error: result.message };
    for (const row of result.data) {
      if (row.aksi !== "SETUJUI" || typeof row.level !== "number") continue;
      daftar.push({
        dokumenId: row.dokumen_id,
        level: row.level,
        actorId: row.actor_id,
        siklusApproval:
          typeof row.siklus_approval === "number" ? row.siklus_approval : 0,
      });
    }
  }

  return { daftar, error: null };
}

async function ambilTindakanSiklus(
  supabase: SupabaseClient,
  aktor: { id: string; peran: Peran | null },
): Promise<{ daftar: TindakanAntrean[]; error: string | null }> {
  const { data, error } = await readAllPages((from, to) => supabase
    .from("dokumen")
    .select("id,tipe,nomor,status,pembuat_id,updated_at")
    .in("tipe", ["BKM", "SO", "RJ", "WO", "PERMINTAAN_PEMBELIAN", "RETUR_PEMASOK"])
    .in("status", ["DICATAT", "DRAFT", "REVISI", "DIRENCANAKAN", "DIAJUKAN", "DISETUJUI"])
    .order("updated_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to));
  if (error) return { daftar: [], error };

  const daftar: TindakanAntrean[] = [];
  for (const row of data ?? []) {
    if (!isRecord(row)) continue;
    const tindakan = tindakanSiklus({ id: asString(row.id), tipe: asString(row.tipe), nomor: asString(row.nomor), status: asString(row.status), pembuatId: asString(row.pembuat_id), mulaiMenunggu: asString(row.updated_at) }, aktor, cekIzin);
    if (tindakan) daftar.push(tindakan);
  }
  return { daftar, error: null };
}

async function ambilVerifikasiPembayaranPemasok(
  supabase: SupabaseClient,
  aktor: { id: string; peran: Peran | null },
): Promise<{ daftar: TindakanAntrean[]; error: string | null }> {
  if (!cekIzin(aktor.peran, "verifikasi_pembayaran_pemasok") || !cekIzin(aktor.peran, "lihat_pembayaran_pemasok")) {
    return { daftar: [], error: null };
  }
  const { data, error } = await readAllPages((from, to) => supabase
    .from("pembayaran_pemasok")
    .select("dokumen_id,dokumen:dokumen!pembayaran_pemasok_dokumen_id_fkey!inner(id,nomor,status,pembuat_id,updated_at)")
    .is("diverifikasi_oleh", null)
    .eq("dokumen.status", "DIAJUKAN")
    .order("dokumen_id")
    .range(from, to));
  if (error) return { daftar: [], error };
  const daftar: TindakanAntrean[] = [];
  for (const row of data) {
    if (!isRecord(row)) continue;
    const doc = Array.isArray(row.dokumen) ? row.dokumen[0] : row.dokumen;
    if (!isRecord(doc) || asString(doc.pembuat_id) === aktor.id) continue;
    const id = asString(doc.id);
    daftar.push({ dokumenId: id, nomor: asString(doc.nomor), jenis: "Pembayaran pemasok", siklus: "Pengeluaran", tahap: "Verifikasi pembayaran pemasok", mulaiMenunggu: asString(doc.updated_at), tautan: `/pengeluaran/pembayaran?bayar=${encodeURIComponent(id)}` });
  }
  return { daftar, error: null };
}

/**
 * Read model dashboard. Actor identity comes only from the server session, and
 * every row is filtered by approval role and separation of duties here, not in
 * the browser.
 */
export async function getDataDashboard(aktor: {
  id: string;
  peran: Peran | null;
}): Promise<DataDashboard> {
  const context = await getDokumenExecutionContext();
  if (!context.ok) {
    return gagal(Object.keys(SIKLUS_PER_TIPE), context.message);
  }

  const supabase = context.data.supabase;

  const jenis = await ambilJenis(supabase);
  if (jenis.error) {
    return gagal(Object.keys(SIKLUS_PER_TIPE));
  }

  const statusMenunggu = [
    ...new Set(
      [...jenis.daftar.values()]
        .filter((item) => item.perluApproval && item.statusMenungguApproval)
        .map((item) => item.statusMenungguApproval as string),
    ),
  ];

  const dokumen = await ambilDokumen(supabase, statusMenunggu, jenis.daftar);
  if (dokumen.error) {
    return gagal(jenis.tipeTerdaftar);
  }

  const persetujuan = await ambilPersetujuan(
    supabase,
    dokumen.daftar.map((item) => item.id),
  );
  if (persetujuan.error) {
    return gagal(jenis.tipeTerdaftar);
  }

  const tindakan = await ambilTindakanSiklus(supabase, aktor);
  if (tindakan.error) return gagal(jenis.tipeTerdaftar);
  const pembayaranPemasok = await ambilVerifikasiPembayaranPemasok(supabase, aktor);
  if (pembayaranPemasok.error) return gagal(jenis.tipeTerdaftar);

  const hasil = susunAntrean(dokumen.daftar, persetujuan.daftar, aktor);
  const sumber = sumberPerSiklus(jenis.tipeTerdaftar, false);
  const antrean = [...hasil.antrean, ...tindakan.daftar, ...pembayaranPemasok.daftar].sort((a, b) =>
    Date.parse(a.mulaiMenunggu) - Date.parse(b.mulaiMenunggu) || a.nomor.localeCompare(b.nomor, "id"));

  return {
    ringkasan: {
      antrean,
      kartu: hitungKartu(antrean, sumber),
      tanpaSiklus: hasil.tanpaSiklus,
    },
    error: null,
  };
}
