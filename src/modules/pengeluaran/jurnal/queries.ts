import { createAdminClient } from "@/lib/supabase/admin";

import {
  SUMBER_JURNAL_PENGELUARAN,
  type JurnalPengeluaranBaris,
  type JurnalPengeluaranDetail,
  type JurnalPengeluaranRingkas,
} from "./types";

type Row = Record<string, unknown>;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUMBER: readonly string[] = [...SUMBER_JURNAL_PENGELUARAN];

export async function listJurnalPengeluaran(opts?: {
  sumberTipe?: string;
  q?: string;
}): Promise<JurnalPengeluaranRingkas[]> {
  const supabase = createAdminClient();
  if (!supabase) return [];

  let query = supabase
    .from("jurnal")
    .select(
      `
      id,
      tanggal,
      sumber_tipe,
      sumber_id,
      sumber_nomor,
      sumber_pemicu,
      jurnal_asal_id,
      created_at,
      detail_jurnal ( debit::text, kredit::text )
    `,
    )
    .in("sumber_tipe", SUMBER)
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);

  if (opts?.sumberTipe && opts.sumberTipe !== "SEMUA") {
    query = query.eq("sumber_tipe", opts.sumberTipe);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  const rows = (data ?? []) as unknown as Row[];

  // PEMBALIKAN is a shared source code. Keep only reversals whose original
  // journal belongs to this cycle, so a purchase journal never shows a sales
  // or payroll reversal.
  const asalIds = rows
    .filter(
      (row) =>
        String(row.sumber_tipe) === "PEMBALIKAN" && row.jurnal_asal_id,
    )
    .map((row) => String(row.jurnal_asal_id));
  const asalSumber = new Map<string, string>();
  if (asalIds.length > 0) {
    const { data: asal } = await supabase
      .from("jurnal")
      .select("id,sumber_tipe")
      .in("id", [...new Set(asalIds)]);
    for (const item of (asal ?? []) as unknown as Row[]) {
      asalSumber.set(String(item.id), String(item.sumber_tipe));
    }
  }

  const qLower = opts?.q?.trim().toLowerCase() ?? "";

  return rows
    .filter((row) => {
      if (String(row.sumber_tipe) !== "PEMBALIKAN") return true;
      const asal = row.jurnal_asal_id
        ? asalSumber.get(String(row.jurnal_asal_id))
        : undefined;
      return asal ? SUMBER.includes(asal) : false;
    })
    .map((row) => {
      const baris = (row.detail_jurnal ?? []) as Row[];
      const totalDebit = baris.reduce((sum, item) => sum + Number(item.debit ?? 0), 0);
      const totalKredit = baris.reduce((sum, item) => sum + Number(item.kredit ?? 0), 0);
      return {
        id: String(row.id),
        tanggal: String(row.tanggal),
        sumberTipe: String(row.sumber_tipe),
        sumberId: String(row.sumber_id),
        sumberNomor: String(row.sumber_nomor),
        sumberPemicu: String(row.sumber_pemicu),
        totalDebit,
        totalKredit,
        jurnalAsalId: row.jurnal_asal_id ? String(row.jurnal_asal_id) : null,
        createdAt: String(row.created_at),
      };
    })
    .filter((jurnal) => {
      if (!qLower) return true;
      return (
        jurnal.sumberNomor.toLowerCase().includes(qLower) ||
        jurnal.sumberTipe.toLowerCase().includes(qLower) ||
        jurnal.sumberPemicu.toLowerCase().includes(qLower)
      );
    });
}

export async function getJurnalPengeluaranDetail(
  id: string,
): Promise<JurnalPengeluaranDetail | null> {
  if (!UUID_REGEX.test(id)) return null;
  const supabase = createAdminClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("jurnal")
    .select(
      `
      id,
      tanggal,
      sumber_tipe,
      sumber_id,
      sumber_nomor,
      sumber_pemicu,
      jurnal_asal_id,
      created_at,
      detail_jurnal (
        id,
        debit::text,
        kredit::text,
        akun:akun_id ( nomor, nama, peran )
      )
    `,
    )
    .eq("id", id)
    .in("sumber_tipe", SUMBER)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as unknown as Row;

  // A reversal must point back to a Pengeluaran journal, not another cycle.
  if (String(row.sumber_tipe) === "PEMBALIKAN") {
    if (!row.jurnal_asal_id) return null;
    const { data: asal } = await supabase
      .from("jurnal")
      .select("sumber_tipe")
      .eq("id", String(row.jurnal_asal_id))
      .maybeSingle();
    const tipeAsal = asal ? String((asal as unknown as Row).sumber_tipe) : "";
    if (!SUMBER.includes(tipeAsal) || tipeAsal === "PEMBALIKAN") return null;
  }

  const barisRows = (row.detail_jurnal ?? []) as Row[];
  const baris: JurnalPengeluaranBaris[] = barisRows.map((item) => {
    const akunRaw = Array.isArray(item.akun) ? item.akun[0] : item.akun;
    const akun = (akunRaw ?? {}) as Row;
    return {
      id: String(item.id),
      akunNomor: String(akun.nomor ?? "-"),
      akunNama: String(akun.nama ?? "-"),
      akunPeran: String(akun.peran ?? "-"),
      debit: Number(item.debit ?? 0),
      kredit: Number(item.kredit ?? 0),
    };
  });

  const totalDebit = baris.reduce((sum, item) => sum + item.debit, 0);
  const totalKredit = baris.reduce((sum, item) => sum + item.kredit, 0);

  return {
    id: String(row.id),
    tanggal: String(row.tanggal),
    sumberTipe: String(row.sumber_tipe),
    sumberId: String(row.sumber_id),
    sumberNomor: String(row.sumber_nomor),
    sumberPemicu: String(row.sumber_pemicu),
    totalDebit,
    totalKredit,
    jurnalAsalId: row.jurnal_asal_id ? String(row.jurnal_asal_id) : null,
    createdAt: String(row.created_at),
    baris,
  };
}
