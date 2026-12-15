import { parseDecimal, type DecimalOptions } from "../ledger/money.ts";
import { DAFTAR_AKUN_PERSEDIAAN } from "../ledger/rules.ts";

/** INT-003 read-only reconciliation (D-25, D-41, D-43, D-50, D-52). */

export interface AkunPersediaanRingkas {
  nomor: string;
  peran: string;
}

export interface SaldoStokRekonsiliasi {
  produkId: string;
  gudangId: string;
  qty: string;
  nilai: string;
  hargaRata: string;
}

export interface MutasiRekonsiliasi {
  id: string;
  produkId: string;
  gudangId: string;
  tanggal: string;
  tipe: string;
  qty: string;
  sumberTipe: string;
}

export interface BarisJurnalRekonsiliasi {
  akunPeran: string;
  debit: string;
  kredit: string;
}

export interface MasterRingkas {
  id: string;
  kode: string;
  nama: string;
}

export interface DataRekonsiliasiStok {
  saldo: readonly SaldoStokRekonsiliasi[];
  mutasi: readonly MutasiRekonsiliasi[];
  produk: readonly MasterRingkas[];
  gudang: readonly MasterRingkas[];
  akun: readonly AkunPersediaanRingkas[];
  jurnal: readonly BarisJurnalRekonsiliasi[];
}

export type JenisSelisihStok =
  | "qty_mutasi"
  | "nilai_saldo"
  | "stok_fisik"
  | "saldo_negatif"
  | "tanpa_mutasi"
  | "jurnal_persediaan";

export interface BarisRekonsiliasiStok {
  produkId: string;
  produkKode: string;
  gudangId: string;
  gudangKode: string;
  qtySaldo: string;
  qtyMutasi: string;
  /** Null when the pair has never been counted (no stock opname yet). */
  qtyFisikTercatat: string | null;
  qtyFisikDisesuaikan: string | null;
  nilaiSaldoCents: string;
  nilaiHitungCents: string;
  status: "cocok" | "selisih";
}

export interface SelisihRekonsiliasiStok {
  jenis: JenisSelisihStok;
  produk: string;
  gudang: string;
  keterangan: string;
  nilaiSaldo: string;
  nilaiPembanding: string;
  selisih: string;
}

export interface HasilRekonsiliasiStok {
  status: "ditolak" | "lulus" | "gagal";
  alasan: string | null;
  akunKurang: string[];
  baris: BarisRekonsiliasiStok[];
  selisih: SelisihRekonsiliasiStok[];
  ringkasan: {
    jumlahPasangan: number;
    totalSaldoCents: string;
    totalJurnalPersediaanCents: string;
    selisihJurnalCents: string;
    aturanPembulatan: string;
  };
}

const PILIHAN_QTY: DecimalOptions = {
  scale: 4,
  allowNegative: true,
  rejectExcessPrecision: true,
  maxWholeDigits: 14,
};
const PILIHAN_UANG: DecimalOptions = {
  scale: 2,
  allowNegative: true,
  rejectExcessPrecision: false,
  maxWholeDigits: 16,
};
const PEMBAGI_NILAI = BigInt(1_000_000); // qty(4) × harga(4) → cents(2)

function angkaQty(value: string): bigint {
  const hasil = parseDecimal(value, PILIHAN_QTY);
  if (hasil === null) throw new Error(`Qty tidak valid: ${value}`);
  return hasil;
}

function angkaUang(value: string): bigint {
  const hasil = parseDecimal(value, PILIHAN_UANG);
  if (hasil === null) throw new Error(`Nilai uang tidak valid: ${value}`);
  return hasil;
}

function absolutQty(units: bigint): bigint {
  return units < BigInt(0) ? -units : units;
}

function qtyBertanda(item: MutasiRekonsiliasi): bigint {
  const qty = angkaQty(item.qty);
  if (item.tipe === "KELUAR" || item.tipe === "TRANSFER_KELUAR") {
    return -absolutQty(qty);
  }
  if (item.tipe === "MASUK" || item.tipe === "TRANSFER_MASUK") {
    return absolutQty(qty);
  }
  return qty;
}

function teksQty(units: bigint): string {
  const negatif = units < BigInt(0);
  const absolut = negatif ? -units : units;
  const bulat = absolut / BigInt(10_000);
  const pecahan = (absolut % BigInt(10_000)).toString().padStart(4, "0");
  return `${negatif ? "-" : ""}${bulat}.${pecahan}`;
}

function teksUang(cents: bigint): string {
  const negatif = cents < BigInt(0);
  const absolut = negatif ? -cents : cents;
  const ruang = absolut / BigInt(100);
  const sen = (absolut % BigInt(100)).toString().padStart(2, "0");
  return `${negatif ? "-" : ""}${ruang}.${sen}`;
}

/** Half away from zero at two decimals; PT-03 requires exact comparison afterwards. */
function nilaiDariQtyHarga(qtyUnits: bigint, hargaUnits: bigint): bigint {
  const numerator = qtyUnits * hargaUnits;
  const negatif = numerator < BigInt(0);
  const absolut = negatif ? -numerator : numerator;
  const bulat = (absolut + PEMBAGI_NILAI / BigInt(2)) / PEMBAGI_NILAI;
  return negatif ? -bulat : bulat;
}

function tandaQty(units: bigint): string {
  return units > BigInt(0) ? `+${teksQty(units)}` : teksQty(units);
}

function tandaUang(cents: bigint): string {
  return cents > BigInt(0) ? `+${teksUang(cents)}` : teksUang(cents);
}

function kunci(produkId: string, gudangId: string): string {
  return `${produkId}\u0000${gudangId}`;
}

function urutanMutasi(item: MutasiRekonsiliasi): [number, string] {
  const waktu = Date.parse(item.tanggal);
  return [Number.isNaN(waktu) ? 0 : waktu, item.id];
}

function lebihAwal(
  a: MutasiRekonsiliasi,
  b: MutasiRekonsiliasi,
): boolean {
  const [waktuA, idA] = urutanMutasi(a);
  const [waktuB, idB] = urutanMutasi(b);
  return waktuA < waktuB || (waktuA === waktuB && idA < idB);
}

function periksaAkun(akun: readonly AkunPersediaanRingkas[]): string[] {
  const kurang: string[] = [];
  for (const yangDibutuhkan of DAFTAR_AKUN_PERSEDIAAN) {
    const ada = akun.some(
      (item) =>
        item.nomor === yangDibutuhkan.nomor &&
        item.peran === yangDibutuhkan.peran,
    );
    if (!ada) {
      kurang.push(
        `${yangDibutuhkan.nomor} (${yangDibutuhkan.label})`,
      );
    }
  }
  return kurang;
}

function ditolak(akunKurang: string[]): HasilRekonsiliasiStok {
  return {
    status: "ditolak",
    alasan: `Akun persediaan belum ditetapkan: ${akunKurang.join(", ")}.`,
    akunKurang,
    baris: [],
    selisih: [],
    ringkasan: {
      jumlahPasangan: 0,
      totalSaldoCents: "0",
      totalJurnalPersediaanCents: "0",
      selisihJurnalCents: "0",
      aturanPembulatan: "setengah ke atas ke dua desimal",
    },
  };
}

/**
 * Compares physical stock (latest opname), movement sums, balances, and the
 * inventory ledger. Pure: callers own the core reads and never write here.
 */
export function hitungRekonsiliasiStok(
  data: DataRekonsiliasiStok,
): HasilRekonsiliasiStok {
  const akunKurang = periksaAkun(data.akun);
  if (akunKurang.length > 0) return ditolak(akunKurang);

  const labelProduk = new Map(data.produk.map((item) => [item.id, item]));
  const labelGudang = new Map(data.gudang.map((item) => [item.id, item]));
  const nama = (peta: Map<string, MasterRingkas>, id: string) =>
    peta.get(id)?.kode ?? id;
  const mutasiPerPasangan = new Map<string, MutasiRekonsiliasi[]>();
  for (const item of data.mutasi) {
    const k = kunci(item.produkId, item.gudangId);
    const daftar = mutasiPerPasangan.get(k) ?? [];
    daftar.push(item);
    mutasiPerPasangan.set(k, daftar);
  }

  const pasangan = new Set<string>();
  for (const item of data.saldo) {
    pasangan.add(kunci(item.produkId, item.gudangId));
  }
  for (const k of mutasiPerPasangan.keys()) pasangan.add(k);

  const baris: BarisRekonsiliasiStok[] = [];
  const selisih: SelisihRekonsiliasiStok[] = [];
  let totalSaldo = BigInt(0);

  for (const k of pasangan) {
    const [produkId, gudangId] = k.split("\u0000");
    const produkKode = nama(labelProduk, produkId);
    const gudangKode = nama(labelGudang, gudangId);
    const saldo = data.saldo.find(
      (item) => kunci(item.produkId, item.gudangId) === k,
    );
    const mutasi = [...(mutasiPerPasangan.get(k) ?? [])].sort((a, b) =>
      lebihAwal(a, b) ? -1 : lebihAwal(b, a) ? 1 : 0,
    );

    const qtySaldo = saldo ? angkaQty(saldo.qty) : BigInt(0);
    const nilaiSaldo = saldo ? angkaUang(saldo.nilai) : BigInt(0);
    const nilaiHitung = saldo
      ? nilaiDariQtyHarga(qtySaldo, angkaQty(saldo.hargaRata))
      : BigInt(0);
    const qtyMutasi = mutasi.reduce(
      (jumlah, item) => jumlah + qtyBertanda(item),
      BigInt(0),
    );
    totalSaldo += nilaiSaldo;

    const opname = mutasi.filter((item) => item.sumberTipe === "OPNAME");
    const opnameTerakhir = opname.at(-1) ?? null;
    const sampaiOpname = opnameTerakhir
      ? mutasi
          .filter((item) => !lebihAwal(opnameTerakhir, item))
          .reduce((jumlah, item) => jumlah + qtyBertanda(item), BigInt(0))
      : BigInt(0);
    const qtyFisikDisesuaikan = opnameTerakhir
      ? sampaiOpname + (qtyMutasi - sampaiOpname)
      : qtyMutasi;

    let adaSelisih = false;
    const tambah = (item: SelisihRekonsiliasiStok) => {
      selisih.push(item);
      adaSelisih = true;
    };

    if (qtySaldo !== qtyMutasi) {
      tambah({
        jenis: "qty_mutasi",
        produk: produkKode,
        gudang: gudangKode,
        keterangan: "Qty saldo berbeda dengan jumlah mutasi stok",
        nilaiSaldo: teksQty(qtySaldo),
        nilaiPembanding: teksQty(qtyMutasi),
        selisih: tandaQty(qtySaldo - qtyMutasi),
      });
    }
    if (nilaiSaldo !== nilaiHitung) {
      tambah({
        jenis: "nilai_saldo",
        produk: produkKode,
        gudang: gudangKode,
        keterangan: "Nilai saldo berbeda dengan qty × harga rata",
        nilaiSaldo: teksUang(nilaiSaldo),
        nilaiPembanding: teksUang(nilaiHitung),
        selisih: tandaUang(nilaiSaldo - nilaiHitung),
      });
    }
    if (opnameTerakhir && qtySaldo !== qtyFisikDisesuaikan) {
      tambah({
        jenis: "stok_fisik",
        produk: produkKode,
        gudang: gudangKode,
        keterangan: `Stok fisik hasil opname ${opnameTerakhir.id} berbeda dengan saldo`,
        nilaiSaldo: teksQty(qtySaldo),
        nilaiPembanding: teksQty(qtyFisikDisesuaikan),
        selisih: tandaQty(qtySaldo - qtyFisikDisesuaikan),
      });
    }
    if (qtySaldo < BigInt(0)) {
      tambah({
        jenis: "saldo_negatif",
        produk: produkKode,
        gudang: gudangKode,
        keterangan: "Saldo qty negatif tidak diperbaiki oleh rekonsiliasi",
        nilaiSaldo: teksQty(qtySaldo),
        nilaiPembanding: "0.0000",
        selisih: teksQty(qtySaldo),
      });
    }
    if (saldo && mutasi.length === 0 && qtySaldo !== BigInt(0)) {
      tambah({
        jenis: "tanpa_mutasi",
        produk: produkKode,
        gudang: gudangKode,
        keterangan: "Saldo ada tanpa mutasi stok",
        nilaiSaldo: teksQty(qtySaldo),
        nilaiPembanding: "0.0000",
        selisih: tandaQty(qtySaldo),
      });
    }

    baris.push({
      produkId,
      produkKode,
      gudangId,
      gudangKode,
      qtySaldo: teksQty(qtySaldo),
      qtyMutasi: teksQty(qtyMutasi),
      qtyFisikTercatat: opnameTerakhir ? teksQty(sampaiOpname) : null,
      qtyFisikDisesuaikan: opnameTerakhir ? teksQty(qtyFisikDisesuaikan) : null,
      nilaiSaldoCents: nilaiSaldo.toString(),
      nilaiHitungCents: nilaiHitung.toString(),
      status: adaSelisih ? "selisih" : "cocok",
    });
  }

  let jurnalPersediaan = BigInt(0);
  for (const barisJurnal of data.jurnal) {
    if (
      !DAFTAR_AKUN_PERSEDIAAN.some(
        (item) => item.peran === barisJurnal.akunPeran,
      )
    ) {
      continue;
    }
    jurnalPersediaan +=
      angkaUang(barisJurnal.debit) - angkaUang(barisJurnal.kredit);
  }
  const selisihJurnal = totalSaldo - jurnalPersediaan;
  if (selisihJurnal !== BigInt(0)) {
    selisih.push({
      jenis: "jurnal_persediaan",
      produk: "Semua produk",
      gudang: "Semua gudang",
      keterangan: `Total saldo berbeda dengan persediaan di neraca (${DAFTAR_AKUN_PERSEDIAAN.map((item) => item.nomor).join(", ")})`,
      nilaiSaldo: teksUang(totalSaldo),
      nilaiPembanding: teksUang(jurnalPersediaan),
      selisih: tandaUang(selisihJurnal),
    });
  }

  const bandingkan = (a: string, b: string) => a.localeCompare(b, "id");
  baris.sort(
    (a, b) =>
      bandingkan(a.produkKode, b.produkKode) ||
      bandingkan(a.gudangKode, b.gudangKode) ||
      bandingkan(a.produkId, b.produkId) ||
      bandingkan(a.gudangId, b.gudangId),
  );
  selisih.sort(
    (a, b) =>
      bandingkan(a.jenis, b.jenis) ||
      bandingkan(a.produk, b.produk) ||
      bandingkan(a.gudang, b.gudang) ||
      bandingkan(a.keterangan, b.keterangan),
  );

  return {
    status: selisih.length === 0 ? "lulus" : "gagal",
    alasan: null,
    akunKurang: [],
    baris,
    selisih,
    ringkasan: {
      jumlahPasangan: baris.length,
      totalSaldoCents: totalSaldo.toString(),
      totalJurnalPersediaanCents: jurnalPersediaan.toString(),
      selisihJurnalCents: selisihJurnal.toString(),
      aturanPembulatan: "setengah ke atas ke dua desimal",
    },
  };
}
