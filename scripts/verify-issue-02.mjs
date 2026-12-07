#!/usr/bin/env node
// ISSUE-02 — tunjangan tetap memakai kode jabatan yang benar.
//
// Menjalankan kalkulasi payroll murni dengan tarif contoh dan dua karyawan:
// satu jabatan yang punya komponen (OPERATOR) dan satu yang tidak.

import assert from "node:assert/strict";

import { pasangPemuatTs } from "./lib/ts-loader.mjs";

pasangPemuatTs();
const { hitungPayroll } = await import(
  "../src/modules/penggajian/payroll/hitung.ts"
);
const { tabelTarif } = await import(
  "../src/modules/penggajian/payroll/tarif.ts"
);

const periode = {
  id: "uji-periode-02",
  nama: "Periode 2026-06",
  mulai: "2026-06-01",
  selesai: "2026-06-30",
  status: "DRAFT_TERHITUNG",
  riwayat: [],
  otorisasi: [],
  validasi: [],
  pengembalian: null,
};

function karyawan(jabatanKode, nama) {
  return {
    id: `uji-${jabatanKode}`,
    nama,
    nik: `327301010101${jabatanKode.length}${nama.length}`.slice(0, 16),
    departemen: "Produksi",
    jabatanKode,
    ptkpKode: "TK/0",
    tanggalMasuk: "2026-01-01",
    tanggalKeluar: null,
    gajiPokok: 5_000_000,
    hariHadir: 22,
    hariAlpha: 0,
    adaPresensiTervalidasi: true,
    lembur: [],
  };
}

const hasil = hitungPayroll(
  periode,
  [
    karyawan("OPERATOR", "Operator Uji"),
    karyawan("TANPA_TUNJANGAN", "Tanpa Tunjangan"),
  ],
  tabelTarif(),
);

assert.equal(hasil.ok, true, hasil.ok ? "" : hasil.message);

const operator = hasil.data.baris.find((row) => row.nama === "Operator Uji");
const tanpa = hasil.data.baris.find((row) => row.nama === "Tanpa Tunjangan");
assert.ok(operator && tanpa);

const tunjanganOperator = operator.komponen.find(
  (k) => k.kode === "TUNJANGAN_TETAP",
);
const tunjanganTanpa = tanpa.komponen.find(
  (k) => k.kode === "TUNJANGAN_TETAP",
);

assert.equal(tunjanganOperator.nilai, 500_000);
assert.match(tunjanganOperator.dasar, /500\.000/);
assert.equal(tunjanganTanpa.nilai, 0);
assert.match(tunjanganTanpa.dasar, /tidak ada komponen tunjangan/i);

assert.ok(operator.bruto > tanpa.bruto);
assert.equal(tunjanganOperator.nilaiMentah, 500_000);

console.log("[PASS] OPERATOR menerima tunjangan tetap 500.000");
console.log("[PASS] jabatan tanpa komponen menerima 0 dengan alasan yang terlihat");
console.log("[PASS] tunjangan ikut menaikkan bruto dan dasar hitung");
console.log("[dataset] verifikasi issue 02 lulus");
