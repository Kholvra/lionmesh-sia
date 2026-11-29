import type { BarisJurnal } from "@/core/ledger";
import { formatCents, moneyToCents, parseDecimal } from "@/core/ledger/money";
import { fail, ok, type Result } from "@/lib/result";
import type { TipeKaryawan } from "@/modules/penggajian/karyawan/types";
import {
  KODE_KOMPONEN_DIKNOWN,
  PERAN_AKUN,
  TIPE_BEBAN,
} from "@/modules/penggajian/jurnal/konstanta";

const OPSI_MENTAH = {
  scale: 4,
  allowNegative: false,
  rejectExcessPrecision: true,
  maxWholeDigits: 16,
} as const;

export type KomponenSumber = {
  kode: string;
  jenis: "tambah" | "kurang";
  nilai: string;
  nilaiMentah: string;
};

export type BarisGajiSumber = {
  karyawanId: string;
  nama: string;
  nik: string;
  departemen: string;
  tipe: TipeKaryawan;
  komponen: readonly KomponenSumber[];
};

type Akumulasi = {
  beban: Map<string, bigint>;
  utangGaji: bigint;
  selisih: bigint;
};

/** D-51(b): a raw component rounds to whole rupiah; the net difference goes to 603. */
function centsDariMentah(nilai: string): bigint | null {
  const satuan = parseDecimal(nilai, OPSI_MENTAH);
  if (satuan === null) return null;
  return ((satuan + BigInt(5000)) / BigInt(10000)) * BigInt(100);
}

function tambahBaris(
  baris: BarisJurnal[],
  akunPeran: string,
  debit: bigint,
  kredit: bigint,
): void {
  if (debit === BigInt(0) && kredit === BigInt(0)) return;
  baris.push({
    akunPeran,
    debit: debit > BigInt(0) ? formatCents(debit) : "0",
    kredit: kredit > BigInt(0) ? formatCents(kredit) : "0",
  });
}

function akumulasiKaryawan(
  akumulasi: Akumulasi,
  baris: BarisGajiSumber,
): string | null {
  const peranBeban = TIPE_BEBAN[baris.tipe];
  if (!peranBeban) {
    return `Tipe karyawan ${baris.tipe} tidak dikenal dalam jurnal payroll.`;
  }

  let neto = BigInt(0);
  let mentahBulat = BigInt(0);
  for (const komponen of baris.komponen) {
    if (!KODE_KOMPONEN_DIKNOWN.includes(komponen.kode as (typeof KODE_KOMPONEN_DIKNOWN)[number])) {
      return `Komponen gaji ${komponen.kode} tidak dikenal dalam jurnal payroll.`;
    }
    if (komponen.jenis !== "tambah" && komponen.jenis !== "kurang") {
      return `Jenis komponen ${komponen.jenis} tidak valid.`;
    }
    const nilai = moneyToCents(komponen.nilai);
    const mentah = centsDariMentah(komponen.nilaiMentah);
    if (mentah === null) {
      return `Nilai mentah komponen ${komponen.kode} tidak valid.`;
    }
    const tanda = komponen.jenis === "tambah" ? BigInt(1) : BigInt(-1);
    neto += tanda * nilai;
    mentahBulat += tanda * mentah;
  }

  if (neto < BigInt(0)) {
    return `Gaji bersih ${baris.nik} bernilai negatif; jurnal ditolak.`;
  }
  akumulasi.beban.set(peranBeban, (akumulasi.beban.get(peranBeban) ?? BigInt(0)) + mentahBulat);
  akumulasi.utangGaji += neto;
  akumulasi.selisih += mentahBulat - neto;
  return null;
}

/**
 * Accrual: Dr expense by employee type / Cr net salary payable. BPJS and
 * PPh 21 are display-only (D-60b), so they are absent from every journal line.
 * Rounding lands on the shared 603 account (D-77), never inside salary expense.
 */
export function susunBarisAkrual(baris: readonly BarisGajiSumber[]): Result<BarisJurnal[]> {
  const akumulasi: Akumulasi = { beban: new Map(), utangGaji: BigInt(0), selisih: BigInt(0) };
  for (const item of baris) {
    const pesan = akumulasiKaryawan(akumulasi, item);
    if (pesan) return fail(pesan);
  }

  const hasil: BarisJurnal[] = [];
  for (const [akunPeran, nilai] of akumulasi.beban) {
    tambahBaris(hasil, akunPeran, nilai, BigInt(0));
  }
  tambahBaris(hasil, PERAN_AKUN.utangGaji, BigInt(0), akumulasi.utangGaji);
  if (akumulasi.selisih > BigInt(0)) {
    tambahBaris(hasil, PERAN_AKUN.selisihPembulatan, BigInt(0), akumulasi.selisih);
  } else if (akumulasi.selisih < BigInt(0)) {
    tambahBaris(hasil, PERAN_AKUN.selisihPembulatan, -akumulasi.selisih, BigInt(0));
  }

  if (hasil.length < 2) return fail("Jurnal akrual tidak memiliki baris untuk diposting.");
  const debit = hasil.reduce((total, item) => total + moneyToCents(item.debit), BigInt(0));
  const kredit = hasil.reduce((total, item) => total + moneyToCents(item.kredit), BigInt(0));
  if (debit !== kredit) {
    return fail(`Jurnal tidak seimbang: debit ${formatCents(debit)}, kredit ${formatCents(kredit)}.`);
  }
  return ok(hasil);
}

/** One payment: Dr salary payable / Cr bank, both at the transferred net amount. */
export function susunBarisPembayaran(nominal: string): Result<BarisJurnal[]> {
  let cents: bigint;
  try {
    cents = moneyToCents(nominal);
  } catch {
    return fail("Nominal transfer bukan rupiah bulat; jurnal pembayaran ditolak.");
  }
  if (cents <= BigInt(0)) return fail("Nominal transfer harus lebih dari nol.");
  const nilai = formatCents(cents);
  return ok([
    { akunPeran: PERAN_AKUN.utangGaji, debit: nilai, kredit: "0" },
    { akunPeran: PERAN_AKUN.kasBank, debit: "0", kredit: nilai },
  ]);
}
