import type { BarisJurnal } from "@/core/ledger";
import { formatCents, moneyToCents, parseDecimal } from "@/core/ledger/money";
import { fail, ok, type Result } from "@/lib/result";
import type { TipeKaryawan } from "@/modules/penggajian/karyawan/types";
import {
  KODE_KOMPONEN_DIKNOWN,
  KOMPONEN_BPJS,
  KOMPONEN_PPH21,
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
  jenis: "tambah" | "kurang" | "pemberi_kerja";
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
  utangBpjs: bigint;
  utangPph21: bigint;
  bebanPemberiKerja: bigint;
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
  let bebanMentah = BigInt(0);
  let bpjs = BigInt(0);
  let pph21 = BigInt(0);

  for (const komponen of baris.komponen) {
    if (!KODE_KOMPONEN_DIKNOWN.includes(komponen.kode as (typeof KODE_KOMPONEN_DIKNOWN)[number])) {
      return `Komponen gaji ${komponen.kode} tidak dikenal dalam jurnal payroll.`;
    }
    if (
      komponen.jenis !== "tambah" &&
      komponen.jenis !== "kurang" &&
      komponen.jenis !== "pemberi_kerja"
    ) {
      return `Jenis komponen ${komponen.jenis} tidak valid.`;
    }
    const nilai = moneyToCents(komponen.nilai);
    const mentah = centsDariMentah(komponen.nilaiMentah);
    if (mentah === null) {
      return `Nilai mentah komponen ${komponen.kode} tidak valid.`;
    }
    if (komponen.jenis === "pemberi_kerja") {
      akumulasi.bebanPemberiKerja += nilai;
      continue;
    }
    const tanda = komponen.jenis === "tambah" ? BigInt(1) : BigInt(-1);
    neto += tanda * nilai;

    if (komponen.kode === "POTONGAN_KETIDAKHADIRAN") {
      bebanMentah -= mentah;
    } else if (KOMPONEN_BPJS.includes(komponen.kode as (typeof KOMPONEN_BPJS)[number])) {
      bpjs += nilai;
    } else if (komponen.kode === KOMPONEN_PPH21) {
      pph21 += nilai;
    } else {
      bebanMentah += mentah;
    }
  }

  if (neto < BigInt(0)) {
    return `Gaji bersih ${baris.nik} bernilai negatif; jurnal ditolak.`;
  }

  akumulasi.beban.set(
    peranBeban,
    (akumulasi.beban.get(peranBeban) ?? BigInt(0)) + bebanMentah,
  );
  akumulasi.utangGaji += neto;
  akumulasi.utangBpjs += bpjs;
  akumulasi.utangPph21 += pph21;
  return null;
}

/**
 * Accrual: Dr expense by employee type / Cr net salary payable, BPJS payable,
 * and PPh 21 payable. The employee's absence deduction reduces the expense;
 * the payment to the state stays out of scope (D-60b). Rounding lands on the
 * shared 603 account (D-77), never inside salary expense.
 */
export function susunBarisAkrual(baris: readonly BarisGajiSumber[]): Result<BarisJurnal[]> {
  const akumulasi: Akumulasi = {
    beban: new Map(),
    utangGaji: BigInt(0),
    utangBpjs: BigInt(0),
    utangPph21: BigInt(0),
    bebanPemberiKerja: BigInt(0),
  };
  for (const item of baris) {
    const pesan = akumulasiKaryawan(akumulasi, item);
    if (pesan) return fail(pesan);
  }

  const hasil: BarisJurnal[] = [];
  for (const [akunPeran, nilai] of akumulasi.beban) {
    tambahBaris(hasil, akunPeran, nilai, BigInt(0));
  }
  tambahBaris(hasil, PERAN_AKUN.utangGaji, BigInt(0), akumulasi.utangGaji);
  tambahBaris(hasil, PERAN_AKUN.utangBpjs, BigInt(0), akumulasi.utangBpjs);
  tambahBaris(hasil, PERAN_AKUN.utangPph21, BigInt(0), akumulasi.utangPph21);
  tambahBaris(
    hasil,
    PERAN_AKUN.bebanBpjsPemberiKerja,
    akumulasi.bebanPemberiKerja,
    BigInt(0),
  );
  tambahBaris(
    hasil,
    PERAN_AKUN.utangBpjsPemberiKerja,
    BigInt(0),
    akumulasi.bebanPemberiKerja,
  );

  const debitBeban =
    [...akumulasi.beban.values()].reduce(
      (total, nilai) => total + nilai,
      BigInt(0),
    ) + akumulasi.bebanPemberiKerja;
  const kreditLiabilitas =
    akumulasi.utangGaji +
    akumulasi.utangBpjs +
    akumulasi.utangPph21 +
    akumulasi.bebanPemberiKerja;
  const selisih = debitBeban - kreditLiabilitas;
  if (selisih > BigInt(0)) {
    tambahBaris(hasil, PERAN_AKUN.selisihPembulatan, BigInt(0), selisih);
  } else if (selisih < BigInt(0)) {
    tambahBaris(hasil, PERAN_AKUN.selisihPembulatan, -selisih, BigInt(0));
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
