#!/usr/bin/env node
// ISSUE-05 — akrual payroll mengakui utang BPJS dan PPh 21.
//
// Membangun satu baris gaji sintetis dengan gaji pokok, tunjangan, tiga
// potongan BPJS, PPh 21, dan potongan alpha; lalu memeriksa jurnal akrual.

import assert from "node:assert/strict";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-05 hanya boleh dijalankan terhadap database lokal.",
);

pasangPemuatTs();
const { susunBarisAkrual } = await import(
  "../src/modules/penggajian/jurnal/rules.ts"
);
const { kelompokAkun } = await import("../src/core/ledger/rules.ts");

const hasil = susunBarisAkrual([
  {
    karyawanId: "uji-05",
    nama: "Karyawan Uji",
    nik: "3273010101010001",
    departemen: "Produksi",
    tipe: "PRODUKSI",
    komponen: [
      { kode: "GAJI_POKOK", jenis: "tambah", nilai: "5000000.00", nilaiMentah: "5000000.00" },
      { kode: "TUNJANGAN_TETAP", jenis: "tambah", nilai: "500000.00", nilaiMentah: "500000.00" },
      { kode: "BPJS_JHT", jenis: "kurang", nilai: "100000.00", nilaiMentah: "100000.00" },
      { kode: "BPJS_JP", jenis: "kurang", nilai: "50000.00", nilaiMentah: "50000.00" },
      { kode: "BPJS_KESEHATAN", jenis: "kurang", nilai: "50000.00", nilaiMentah: "50000.00" },
      { kode: "PPH21", jenis: "kurang", nilai: "100000.00", nilaiMentah: "100000.00" },
      { kode: "POTONGAN_KETIDAKHADIRAN", jenis: "kurang", nilai: "50000.00", nilaiMentah: "50000.00" },
    ],
  },
]);

assert.equal(hasil.ok, true, hasil.ok ? "" : hasil.message);
const baris = hasil.data;
const cari = (peran) => baris.find((item) => item.akunPeran === peran);
const debit = baris.reduce((total, item) => total + Number(item.debit), 0);
const kredit = baris.reduce((total, item) => total + Number(item.kredit), 0);

assert.equal(debit, kredit);
assert.equal(Number(cari("tenaga_kerja_langsung").debit), 5_450_000);
assert.equal(Number(cari("utang_gaji").kredit), 5_150_000);
assert.equal(Number(cari("utang_bpjs").kredit), 200_000);
assert.equal(Number(cari("utang_pph21").kredit), 100_000);
assert.equal(cari("selisih_pembulatan"), undefined);

assert.equal(kelompokAkun("utang_bpjs"), "kewajiban");
assert.equal(kelompokAkun("utang_pph21"), "kewajiban");

const client = new Client({ connectionString: DB_URL });
await client.connect();
try {
  const akun = await client.query(
    "select peran from public.akun where peran in ('utang_bpjs','utang_pph21') order by peran",
  );
  assert.deepEqual(
    akun.rows.map((row) => row.peran),
    ["utang_bpjs", "utang_pph21"],
  );
} finally {
  await client.end();
}

console.log("[PASS] debit beban bruto = kredit gaji neto + utang BPJS + utang PPh 21");
console.log("[PASS] akun utang BPJS dan utang PPh 21 tersedia di COA");
console.log("[PASS] kedua peran diklasifikasikan sebagai kewajiban di laporan");
console.log("[dataset] verifikasi issue 05 lulus");
