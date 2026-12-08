#!/usr/bin/env node
// ISSUE-02 — tunjangan tetap memakai kode jabatan yang benar.
//
// Menjalankan kalkulasi payroll murni dengan tarif contoh dan dua karyawan:
// satu jabatan yang punya komponen (OPERATOR) dan satu yang tidak.

import assert from "node:assert/strict";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-02 hanya boleh dijalankan terhadap database lokal.",
);

pasangPemuatTs();
const { hitungPayroll } = await import(
  "../src/modules/penggajian/payroll/hitung.ts"
);
const { susunTabelTarif } = await import(
  "../src/modules/penggajian/payroll/tarif.ts"
);

const client = new Client({ connectionString: DB_URL });
await client.connect();
const tarifRows = (
  await client.query(
    "select jenis, versi, berlaku_dari::text, sumber, contoh, nilai from public.tarif_payroll order by berlaku_dari",
  )
).rows;
const tarif = susunTabelTarif(tarifRows);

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
  tarif,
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

const tanpaKode = hitungPayroll(
  periode,
  [{ ...karyawan("", "Tanpa Kode"), nik: "3273010101010001" }],
  tarif,
);
assert.equal(tanpaKode.ok, false);
assert.match(tanpaKode.message, /master jabatan/i);

try {
  const mapping = await client.query(`
    select k.nama, j.kode
    from public.karyawan k
    join public.jabatan j on j.id = k.jabatan_id
    where j.kode = 'OPERATOR'
    order by k.nik
    limit 1
  `);
  assert.equal(mapping.rows.length, 1);
  assert.equal(mapping.rows[0].kode, "OPERATOR");
  console.log(
    `[PASS] karyawan seed ${mapping.rows[0].nama} terhubung ke jabatan OPERATOR`,
  );
} finally {
  await client.end();
}

console.log("[PASS] OPERATOR menerima tunjangan tetap 500.000");
console.log("[PASS] jabatan tanpa komponen menerima 0 dengan alasan yang terlihat");
console.log("[PASS] tunjangan ikut menaikkan bruto dan dasar hitung");
console.log("[PASS] jabatan kosong menggagalkan draft, bukan diam menjadi nol");
console.log("[dataset] verifikasi issue 02 lulus");
