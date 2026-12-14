import type { SupabaseClient } from "@supabase/supabase-js";

import { listBarisJurnal, type BarisLaporan } from "@/core/ledger";
import { moneyToCents } from "@/core/ledger/money";
import { createClient } from "@/lib/supabase/server";
import { SUMBER_JURNAL } from "@/modules/penggajian/jurnal/konstanta";
import { gagalBaca } from "@/modules/penggajian/periode/queries";
import type { TipeKaryawan } from "@/modules/penggajian/karyawan/types";
import type { BarisGajiSumber, KomponenSumber } from "@/modules/penggajian/jurnal/rules";

export type PeriodeJurnal = {
  id: string;
  dokumenId: string;
  nomor: string;
  nama: string;
  mulai: string;
  selesai: string;
  status: string;
  versi: number;
};

type BarisPeriodeTabel = {
  id: string;
  dokumen_id: string;
  nama: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
};
type BarisDokumenTabel = { nomor: string; status: string; versi: number };

type BarisDraft = { id: string; periode_gaji_id: string };
type BarisKaryawanRow = { id: string; tipe: TipeKaryawan };
type BarisGajiRow = {
  id: string;
  karyawan_id: string;
  nama: string;
  nik: string;
  departemen: string;
};
type BarisKomponenRow = {
  baris_gaji_id: string;
  kode: string;
  jenis: "tambah" | "kurang";
  nilai: string;
  nilai_mentah: string;
};

export type DataAkrual = {
  periode: PeriodeJurnal;
  baris: BarisGajiSumber[];
};

/** Raw core tables: the RLS view hides rows from the admin client (no auth.uid). */
export async function bacaPeriode(
  client: SupabaseClient,
  periodeId: string,
): Promise<PeriodeJurnal | null> {
  const periode = await client
    .from("periode_gaji")
    .select("id, dokumen_id, nama, tanggal_mulai, tanggal_selesai")
    .eq("id", periodeId)
    .maybeSingle<BarisPeriodeTabel>();
  if (periode.error) gagalBaca(periode.error);
  if (!periode.data) return null;
  const dokumen = await client
    .from("dokumen")
    .select("nomor, status, versi")
    .eq("id", periode.data.dokumen_id)
    .maybeSingle<BarisDokumenTabel>();
  if (dokumen.error) gagalBaca(dokumen.error);
  if (!dokumen.data) return null;
  return {
    id: periode.data.id,
    dokumenId: periode.data.dokumen_id,
    nomor: dokumen.data.nomor,
    nama: periode.data.nama,
    mulai: periode.data.tanggal_mulai,
    selesai: periode.data.tanggal_selesai,
    status: dokumen.data.status,
    versi: dokumen.data.versi,
  };
}

/**
 * The approval actor is Direksi, who may not read employee salary details
 * (J-11), so the admin client reads the draft tables and only derived journal
 * lines leave this function. Amounts come from stored rows, never from a form.
 */
export async function bacaDataAkrual(
  client: SupabaseClient,
  periodeId: string,
): Promise<DataAkrual | null> {
  const periode = await bacaPeriode(client, periodeId);
  if (!periode) return null;
  const draft = await client
    .from("draft_payroll")
    .select("id, periode_gaji_id")
    .eq("periode_gaji_id", periodeId)
    .maybeSingle<BarisDraft>();
  if (draft.error) gagalBaca(draft.error);
  if (!draft.data) return null;

  const [karyawan, baris] = await Promise.all([
    client.from("karyawan").select("id, tipe").returns<BarisKaryawanRow[]>(),
    client
      .from("baris_gaji")
      .select("id, karyawan_id, nama, nik, departemen")
      .eq("draft_payroll_id", draft.data.id)
      .order("nik", { ascending: true })
      .returns<BarisGajiRow[]>(),
  ]);
  if (karyawan.error || baris.error) gagalBaca(karyawan.error ?? baris.error);
  if (!karyawan.data || !baris.data) return null;

  const ids = baris.data.map((b) => b.id);
  const komponen = ids.length
    ? await client
        .from("komponen_gaji")
        .select("baris_gaji_id, kode, jenis, nilai::text, nilai_mentah::text")
        .in("baris_gaji_id", ids)
        .returns<BarisKomponenRow[]>()
    : { data: [] as BarisKomponenRow[], error: null };
  if (komponen.error) gagalBaca(komponen.error);

  const tipe = new Map(karyawan.data.map((k) => [k.id, k.tipe]));
  const komponenPerBaris = new Map<string, KomponenSumber[]>();
  for (const k of komponen.data ?? []) {
    const daftarKomponen = komponenPerBaris.get(k.baris_gaji_id) ?? [];
    daftarKomponen.push({ kode: k.kode, jenis: k.jenis, nilai: k.nilai, nilaiMentah: k.nilai_mentah });
    komponenPerBaris.set(k.baris_gaji_id, daftarKomponen);
  }

  return {
    periode,
    baris: baris.data.map((b) => ({
      karyawanId: b.karyawan_id,
      nama: b.nama,
      nik: b.nik,
      departemen: b.departemen,
      tipe: tipe.get(b.karyawan_id) ?? "NON_PRODUKSI",
      komponen: komponenPerBaris.get(b.id) ?? [],
    })),
  };
}

export type PercobaanBerhasil = {
  id: string;
  transferId: string;
  karyawanId: string;
  batchId: string;
  nominal: string;
  referensi: string;
  pada: string;
  ulang: boolean;
};

type BarisTransfer = {
  id: string;
  karyawan_id: string;
  nominal: string;
  status: string;
  updated_at: string;
};
type BarisPercobaan = {
  id: string;
  transfer_gaji_id: string;
  batch_id: string;
  status: string;
  referensi: string | null;
  created_at: string;
  batch: { ulang: boolean } | null;
};

/** All successful transfer attempts in a period, one possible journal each. */
export async function bacaPercobaanBerhasil(
  client: SupabaseClient,
  periodeId: string,
): Promise<PercobaanBerhasil[]> {
  const [transfer, percobaan] = await Promise.all([
    client
      .from("transfer_gaji")
      .select("id, karyawan_id, nominal::text, status, updated_at")
      .eq("periode_gaji_id", periodeId)
      .returns<BarisTransfer[]>(),
    client
      .from("percobaan_transfer_gaji")
      .select("id, transfer_gaji_id, batch_id, status, referensi, created_at, batch:batch_id!inner(ulang)")
      .eq("status", "DIBAYAR")
      .returns<BarisPercobaan[]>(),
  ]);
  if (transfer.error || percobaan.error) gagalBaca(transfer.error ?? percobaan.error);
  const olehTransfer = new Map(
    (transfer.data ?? []).filter((t) => t.status === "DIBAYAR").map((t) => [t.id, t]),
  );
  return (percobaan.data ?? [])
    .filter((p) => olehTransfer.has(p.transfer_gaji_id))
    .map((p) => {
      const t = olehTransfer.get(p.transfer_gaji_id)!;
      return {
        id: p.id,
        transferId: t.id,
        karyawanId: t.karyawan_id,
        batchId: p.batch_id,
        nominal: t.nominal,
        referensi: p.referensi?.trim() ?? "",
        pada: p.created_at,
        ulang: p.batch?.ulang ?? false,
      };
    });
}

/** Existing journals for a source, used for PRE-03/PRE-05 duplicate rejection. */
export async function sumberSudahDijurnal(
  client: SupabaseClient,
  sumberTipe: string,
  sumberIds: readonly string[],
): Promise<Set<string>> {
  if (sumberIds.length === 0) return new Set();
  const { data, error } = await client
    .from("jurnal")
    .select("id, sumber_id")
    .eq("sumber_tipe", sumberTipe)
    .in("sumber_id", [...sumberIds])
    .returns<{ id: string; sumber_id: string }[]>();
  if (error) gagalBaca(error);
  return new Set((data ?? []).map((j) => j.sumber_id));
}

export type RingkasanJurnal = {
  jurnalId: string;
  tanggal: string;
  sumberTipe: string;
  sumberNomor: string;
  sumberPemicu: string;
  debit: bigint;
  kredit: bigint;
  baris: BarisLaporan[];
};

async function idJurnalPeriode(
  supabase: SupabaseClient,
  periodeId: string,
  percobaanIds: readonly string[],
): Promise<string[]> {
  const [akrual, pembayaran] = await Promise.all([
    supabase
      .from("jurnal")
      .select("id")
      .eq("sumber_tipe", SUMBER_JURNAL.akrual)
      .eq("sumber_id", periodeId)
      .returns<{ id: string }[]>(),
    percobaanIds.length > 0
      ? supabase
          .from("jurnal")
          .select("id")
          .eq("sumber_tipe", SUMBER_JURNAL.pembayaran)
          .in("sumber_id", [...percobaanIds])
          .returns<{ id: string }[]>()
      : Promise.resolve({ data: [] as { id: string }[], error: null }),
  ]);
  if (akrual.error || pembayaran.error) gagalBaca(akrual.error ?? pembayaran.error);
  const indukIds = [...(akrual.data ?? []), ...(pembayaran.data ?? [])].map((j) => j.id);
  if (indukIds.length === 0) return [];

  const pembalikan = await supabase
    .from("jurnal")
    .select("id")
    .eq("sumber_tipe", SUMBER_JURNAL.pembalikan)
    .in("jurnal_asal_id", indukIds)
    .returns<{ id: string }[]>();
  if (pembalikan.error) gagalBaca(pembalikan.error);
  return [...indukIds, ...(pembalikan.data ?? []).map((j) => j.id)];
}

/** Journals are read from the ledger detail view (D-43), never from drafts. */
export async function daftarJurnalPeriode(
  periode: PeriodeJurnal,
  percobaanIds: readonly string[] = [],
): Promise<RingkasanJurnal[]> {
  const supabase = await createClient();
  const jurnalIds = await idJurnalPeriode(supabase, periode.id, percobaanIds);
  const hasil = await listBarisJurnal(supabase, { jurnalIds });
  if (!hasil.ok) throw new Error(hasil.message);
  const peta = new Map<string, RingkasanJurnal>();
  for (const baris of hasil.data) {
    const ada = peta.get(baris.jurnalId) ?? {
      jurnalId: baris.jurnalId,
      tanggal: baris.tanggal,
      sumberTipe: baris.sumberTipe,
      sumberNomor: baris.sumberNomor,
      sumberPemicu: baris.sumberPemicu,
      debit: BigInt(0),
      kredit: BigInt(0),
      baris: [],
    };
    ada.debit += moneyToCents(baris.debit);
    ada.kredit += moneyToCents(baris.kredit);
    ada.baris.push(baris);
    peta.set(baris.jurnalId, ada);
  }
  return [...peta.values()].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

export type StatusPosting = {
  akrual: boolean;
  pembayaran: number;
  dibayar: number;
  lengkap: boolean;
  jurnal: RingkasanJurnal[];
};

/** D-60(a): DIPOSTING means the accrual and every payment journal exist. */
export async function statusPosting(
  client: SupabaseClient,
  periodeId: string,
): Promise<StatusPosting> {
  const periode = await bacaPeriode(client, periodeId);
  if (!periode) throw new Error("Periode payroll tidak ditemukan.");
  const percobaan = await bacaPercobaanBerhasil(client, periodeId);
  const jurnal = await daftarJurnalPeriode(
    periode,
    percobaan.map((p) => p.id),
  );
  const akrual = jurnal.some((j) => j.sumberTipe === SUMBER_JURNAL.akrual);
  // Completeness is keyed on the source id, never on the display number, so a
  // readable reference change cannot strand the DIPOSTING gate.
  const sudah = await sumberSudahDijurnal(
    client,
    SUMBER_JURNAL.pembayaran,
    percobaan.map((p) => p.id),
  );
  const belum = percobaan.filter((p) => !sudah.has(p.id)).length;
  return {
    akrual,
    pembayaran: percobaan.length - belum,
    dibayar: percobaan.length,
    lengkap: akrual && belum === 0,
    jurnal,
  };
}
