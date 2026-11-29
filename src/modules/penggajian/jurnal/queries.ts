import { createClient } from "@/lib/supabase/server";
import { dariDesimal } from "@/modules/penggajian/laporan/hitung";
import { gagalBaca } from "@/modules/penggajian/periode/queries";

/* Payroll journals of one period from jurnal_payroll_baris (Accounting only, migration 0044). */

export type JenisJurnal = "PAYROLL" | "PEMBAYARAN_GAJI" | "PEMBALIKAN";

export type BarisJurnal = { akunNomor: string; akunNama: string; akunPeran: string; debit: bigint; kredit: bigint };

export type JurnalPayroll = {
  id: string;
  jenis: JenisJurnal;
  tanggal: string;
  nomor: string;
  pemicu: string;
  asalId: string | null;
  /** True when a reversal journal already points at this one. */
  dibalik: boolean;
  baris: BarisJurnal[];
  totalDebit: bigint;
  totalKredit: bigint;
};

export async function getJurnalPeriode(periodeId: string): Promise<JurnalPayroll[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jurnal_payroll_baris")
    .select("jurnal_id, tanggal, jenis, sumber_nomor, sumber_pemicu, jurnal_asal_id, akun_nomor, akun_nama, akun_peran, debit, kredit, urut")
    .eq("periode_gaji_id", periodeId)
    .order("tanggal")
    .order("urut");
  if (error) gagalBaca(error);
  const peta = new Map<string, JurnalPayroll>();
  for (const r of data ?? []) {
    const ada = peta.get(r.jurnal_id);
    const baris: BarisJurnal = { akunNomor: r.akun_nomor, akunNama: r.akun_nama, akunPeran: r.akun_peran, debit: dariDesimal(r.debit), kredit: dariDesimal(r.kredit) };
    if (ada) {
      ada.baris.push(baris);
      ada.totalDebit += baris.debit;
      ada.totalKredit += baris.kredit;
    } else {
      peta.set(r.jurnal_id, {
        id: r.jurnal_id,
        jenis: r.jenis,
        tanggal: r.tanggal,
        nomor: r.sumber_nomor,
        pemicu: r.sumber_pemicu,
        asalId: r.jurnal_asal_id,
        dibalik: false,
        baris: [baris],
        totalDebit: baris.debit,
        totalKredit: baris.kredit,
      });
    }
  }
  const semua = [...peta.values()];
  const dibalik = new Set(semua.filter((j) => j.asalId).map((j) => j.asalId as string));
  for (const j of semua) j.dibalik = dibalik.has(j.id);
  return semua;
}
