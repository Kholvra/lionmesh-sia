import type { SupabaseClient } from "@supabase/supabase-js";

import { listBarisJurnal } from "@/core/ledger";
import { moneyToCents } from "@/core/ledger/money";
import { formatRupiah } from "@/lib/format/money";
import { LABEL_KOMPONEN, LABEL_TIPE, PERAN_AKUN } from "@/modules/penggajian/jurnal/konstanta";
import { bacaDataAkrual, bacaPeriode, type PeriodeJurnal } from "@/modules/penggajian/jurnal/queries";
import type { TipeKaryawan } from "@/modules/penggajian/karyawan/types";

export type BarisPeran = {
  peran: string;
  nomor: string;
  nama: string;
  debitCents: bigint;
  kreditCents: bigint;
  netoCents: bigint;
};

export type BarisKomponen = {
  kode: string;
  label: string;
  totalCents: bigint;
  /** BPJS/PPh 21 are employee liabilities posted in the payroll accrual. */
  tampilan: boolean;
  /** Employer contribution; a company cost, not an employee deduction. */
  pemberiKerja: boolean;
};

export type BarisKelompok = {
  nama: string;
  jumlahKaryawan: number;
  tambahCents: bigint;
  kurangCents: bigint;
  netoCents: bigint;
  bpjsCents: bigint;
  pphCents: bigint;
  pemberiKerjaCents: bigint;
};

export type BarisKaryawanLaporan = {
  nik: string;
  nama: string;
  departemen: string;
  tipe: TipeKaryawan;
  netoCents: bigint;
  bpjsCents: bigint;
  pphCents: bigint;
  pemberiKerjaCents: bigint;
};

export type LaporanPayroll = {
  periode: PeriodeJurnal;
  status: string;
  bukuBesar: BarisPeran[];
  komponen: BarisKomponen[];
  departemen: BarisKelompok[];
  tipe: BarisKelompok[];
  karyawan: BarisKaryawanLaporan[];
  totalNetoLedgerCents: bigint;
  totalNetoDraftCents: bigint;
  cocok: boolean;
};

const NOL = BigInt(0);

function kelompokBaru(nama: string): BarisKelompok {
  return {
    nama,
    jumlahKaryawan: 0,
    tambahCents: NOL,
    kurangCents: NOL,
    netoCents: NOL,
    bpjsCents: NOL,
    pphCents: NOL,
    pemberiKerjaCents: NOL,
  };
}

function tambahKeKelompok(
  kelompok: BarisKelompok,
  kode: string,
  cents: bigint,
  tanda: bigint,
  pemberiKerja: boolean,
): void {
  if (pemberiKerja) {
    kelompok.pemberiKerjaCents += cents;
    return;
  }
  const bpjs = kode.startsWith("BPJS_");
  const pph = kode === "PPH21";
  kelompok.tambahCents += bpjs || pph ? NOL : tanda > NOL ? cents : NOL;
  kelompok.kurangCents += bpjs || pph ? NOL : tanda < NOL ? cents : NOL;
  kelompok.netoCents += tanda * cents;
  kelompok.bpjsCents += bpjs ? cents : NOL;
  kelompok.pphCents += pph ? cents : NOL;
}

/** The authoritative numbers are ledger rows; payroll rows only add dimensions. */
async function barisLedger(
  supabase: SupabaseClient,
  periode: PeriodeJurnal,
): Promise<BarisPeran[]> {
  const hasil = await listBarisJurnal(supabase, {
    mulai: `${periode.mulai}T00:00:00+07:00`,
    selesai: `${periode.selesai}T23:59:59+07:00`,
  });
  if (!hasil.ok) throw new Error(hasil.message);
  const peta = new Map<string, BarisPeran>();
  for (const baris of hasil.data) {
    const ada = peta.get(baris.akunPeran) ?? {
      peran: baris.akunPeran,
      nomor: baris.akunNomor,
      nama: baris.akunNama,
      debitCents: NOL,
      kreditCents: NOL,
      netoCents: NOL,
    };
    ada.debitCents += moneyToCents(baris.debit);
    ada.kreditCents += moneyToCents(baris.kredit);
    ada.netoCents = ada.debitCents - ada.kreditCents;
    peta.set(baris.akunPeran, ada);
  }
  return [...peta.values()].sort((a, b) => a.nomor.localeCompare(b.nomor, "id", { numeric: true }));
}

/**
 * Reports read the ledger for every posted amount (D-43). The component and
 * department columns are a read-only dimensional view of the same approved
 * draft, reconciled against the ledger in `cocok`; they never replace it.
 */
export async function laporanPayroll(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  periodeId: string,
  perKaryawan: boolean,
): Promise<LaporanPayroll | null> {
  const periode = await bacaPeriode(admin, periodeId);
  if (!periode) return null;
  const data = await bacaDataAkrual(admin, periodeId);
  if (!data) return null;

  const bukuBesar = await barisLedger(supabase, periode);
  const komponenPeta = new Map<string, bigint>();
  const pemberiKerjaKode = new Set<string>();
  const departemenPeta = new Map<string, BarisKelompok>();
  const tipePeta = new Map<TipeKaryawan, BarisKelompok>();
  const karyawan: BarisKaryawanLaporan[] = [];
  let totalNetoDraft = NOL;

  for (const baris of data.baris) {
    const departemen = departemenPeta.get(baris.departemen) ?? kelompokBaru(baris.departemen);
    const tipe = tipePeta.get(baris.tipe) ?? kelompokBaru(LABEL_TIPE[baris.tipe]);
    departemen.jumlahKaryawan += 1;
    tipe.jumlahKaryawan += 1;
    let neto = NOL;
    let bpjs = NOL;
    let pph = NOL;
    let pemberiKerja = NOL;
    for (const k of baris.komponen) {
      const cents = moneyToCents(k.nilai);
      const isPemberiKerja = k.jenis === "pemberi_kerja";
      if (isPemberiKerja) pemberiKerjaKode.add(k.kode);
      const tanda = isPemberiKerja
        ? BigInt(0)
        : k.jenis === "tambah"
          ? BigInt(1)
          : BigInt(-1);
      komponenPeta.set(k.kode, (komponenPeta.get(k.kode) ?? NOL) + cents);
      tambahKeKelompok(departemen, k.kode, cents, tanda, isPemberiKerja);
      tambahKeKelompok(tipe, k.kode, cents, tanda, isPemberiKerja);
      neto += tanda * cents;
      if (isPemberiKerja) {
        pemberiKerja += cents;
        continue;
      }
      if (k.kode.startsWith("BPJS_")) bpjs += cents;
      if (k.kode === "PPH21") pph += cents;
    }
    departemenPeta.set(baris.departemen, departemen);
    tipePeta.set(baris.tipe, tipe);
    totalNetoDraft += neto;
    if (perKaryawan) {
      karyawan.push({
        nik: baris.nik,
        nama: baris.nama,
        departemen: baris.departemen,
        tipe: baris.tipe,
        netoCents: neto,
        bpjsCents: bpjs,
        pphCents: pph,
        pemberiKerjaCents: pemberiKerja,
      });
    }
  }

  const komponen = [...komponenPeta.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kode, totalCents]) => ({
      kode,
      label: LABEL_KOMPONEN[kode] ?? kode,
      totalCents,
      tampilan: kode.startsWith("BPJS_") || kode === "PPH21",
      pemberiKerja: pemberiKerjaKode.has(kode),
    }));
  const utangGaji = bukuBesar.find((b) => b.peran === PERAN_AKUN.utangGaji)?.kreditCents ?? NOL;
  return {
    periode,
    status: periode.status,
    bukuBesar,
    komponen,
    departemen: [...departemenPeta.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    tipe: [...tipePeta.values()],
    karyawan,
    totalNetoLedgerCents: utangGaji,
    totalNetoDraftCents: totalNetoDraft,
    cocok: utangGaji === totalNetoDraft,
  };
}

export type LaporanTKL = {
  periode: PeriodeJurnal;
  baris: BarisPeran[];
  totalCents: bigint;
};

/** Salary expense by employee type, straight from ledger account balances. */
export async function laporanTKL(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  periodeId: string,
): Promise<LaporanTKL | null> {
  const periode = await bacaPeriode(admin, periodeId);
  if (!periode) return null;
  const semua = await barisLedger(supabase, periode);
  const baris = semua.filter(
    (b) => b.peran === PERAN_AKUN.tenagaKerjaLangsung || b.peran === PERAN_AKUN.bebanGajiAdmin,
  );
  return {
    periode,
    baris,
    totalCents: baris.reduce((total, b) => total + b.netoCents, NOL),
  };
}

/** Kept for screens that label a negative ledger balance in the standard form. */
export function rupiahLedger(cents: bigint): string {
  return cents < NOL ? `(${formatRupiah(-cents)})` : formatRupiah(cents);
}
