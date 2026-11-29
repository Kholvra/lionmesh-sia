import assert from "node:assert/strict";
import test from "node:test";

import { cariLedger, dariDesimal, jumlahkan, rekonsiliasi } from "./hitung.ts";
import type { BarisLedger } from "./hitung.ts";

test("dariDesimal membaca teks desimal tanpa number", () => {
  assert.equal(dariDesimal("3000578.00"), BigInt(300057800));
  assert.equal(dariDesimal("12"), BigInt(1200));
  assert.equal(dariDesimal("-0.50"), BigInt(-50));
  assert.equal(dariDesimal("9007199254740993.00"), BigInt("900719925474099300"));
});

test("dariDesimal menolak teks yang bukan angka", () => {
  assert.throws(() => dariDesimal("1e6"), /Nominal tidak valid/);
  assert.throws(() => dariDesimal("1,5"), /Nominal tidak valid/);
  assert.throws(() => dariDesimal(""), /Nominal tidak valid/);
});

test("jumlahkan menjumlah per sen", () => {
  assert.equal(jumlahkan(["0.10", "0.20"]), BigInt(30));
  assert.equal(jumlahkan([]), BigInt(0));
});

const nol = BigInt(0);
const ledger: BarisLedger[] = [
  { akunPeran: "tenaga_kerja_langsung", debit: BigInt(300057800), kredit: nol, debitAkrual: BigInt(300057800), kreditAkrual: nol },
  { akunPeran: "beban_gaji_admin", debit: BigInt(310000000), kredit: nol, debitAkrual: BigInt(310000000), kreditAkrual: nol },
];

test("cariLedger memberi nol untuk akun yang belum punya jurnal", () => {
  assert.equal(cariLedger(ledger, "utang_bpjs").kredit, nol);
});

test("AC-07/AC-08: rincian cocok dengan buku besar", () => {
  const hasil = rekonsiliasi(ledger, [
    { tipe: "PRODUKSI", beban: "3000578.00" },
    { tipe: "NON_PRODUKSI", beban: "3100000.00" },
  ]);
  assert.equal(hasil.cocok, true);
  assert.equal(hasil.bebanLedger, BigInt(610057800));
});

test("rincian yang berbeda dari buku besar tidak dianggap cocok", () => {
  const hasil = rekonsiliasi(ledger, [
    { tipe: "PRODUKSI", beban: "3000578.00" },
    { tipe: "NON_PRODUKSI", beban: "3099999.00" },
  ]);
  assert.equal(hasil.cocok, false);
});
