import { createClient } from "@/lib/supabase/server";
import { dariDesimal } from "@/modules/penggajian/laporan/hitung";
import type { BarisLedger } from "@/modules/penggajian/laporan/hitung";
import { gagalBaca } from "@/modules/penggajian/periode/queries";

/*
 * Payroll reports (GJ-007, migration 0044). Totals per account role come from
 * the general ledger (D-43); the split per department and employee comes from
 * the approved draft, because journals carry no such dimension. The database
 * decides who sees what: HR, Accounting and Direksi read the totals and the
 * department split, only HR and Accounting read the per employee split.
 */

export type AkunLedger = BarisLedger & { akunNomor: string; akunNama: string };
export type RincianDepartemen = { departemen: string; tipe: "PRODUKSI" | "NON_PRODUKSI"; jumlahKaryawan: number; bruto: string; potongan: string; neto: string; beban: string };
export type RincianKaryawan = { karyawanId: string; nama: string; nik: string; departemen: string; tipe: "PRODUKSI" | "NON_PRODUKSI"; bruto: string; potongan: string; neto: string };
export type Kewajiban = { akunPeran: string; akunNomor: string; akunNama: string; saldo: bigint };

export type LaporanPayroll = {
  ledger: AkunLedger[];
  departemen: RincianDepartemen[];
  /** Empty for Direksi: the view returns no rows for that role. */
  karyawan: RincianKaryawan[];
  kewajiban: Kewajiban[];
};

export async function getLaporanPayroll(periodeId: string): Promise<LaporanPayroll> {
  const supabase = await createClient();
  const [l, d, k, w] = await Promise.all([
    supabase.from("laporan_payroll_ledger").select("*").eq("periode_gaji_id", periodeId),
    supabase.from("laporan_payroll_departemen").select("*").eq("periode_gaji_id", periodeId).order("departemen"),
    supabase.from("laporan_payroll_karyawan").select("*").eq("periode_gaji_id", periodeId).order("nik"),
    supabase.from("saldo_kewajiban_payroll").select("*"),
  ]);
  const error = l.error ?? d.error ?? k.error ?? w.error;
  if (error) gagalBaca(error);
  return {
    ledger: (l.data ?? []).map((r) => ({
      akunPeran: r.akun_peran,
      akunNomor: r.akun_nomor,
      akunNama: r.akun_nama,
      debit: dariDesimal(r.debit),
      kredit: dariDesimal(r.kredit),
      debitAkrual: dariDesimal(r.debit_akrual),
      kreditAkrual: dariDesimal(r.kredit_akrual),
    })),
    departemen: (d.data ?? []).map((r) => ({
      departemen: r.departemen,
      tipe: r.tipe,
      jumlahKaryawan: r.jumlah_karyawan,
      bruto: r.bruto,
      potongan: r.potongan,
      neto: r.neto,
      beban: r.beban,
    })),
    karyawan: (k.data ?? []).map((r) => ({
      karyawanId: r.karyawan_id,
      nama: r.nama,
      nik: r.nik,
      departemen: r.departemen,
      tipe: r.tipe,
      bruto: r.bruto,
      potongan: r.potongan,
      neto: r.neto,
    })),
    kewajiban: (w.data ?? []).map((r) => ({ akunPeran: r.akun_peran, akunNomor: r.akun_nomor, akunNama: r.akun_nama, saldo: dariDesimal(r.saldo) })),
  };
}
