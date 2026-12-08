#!/usr/bin/env node
// ISSUE-21 — tarif payroll berversi dari tabel, bukan konstanta kode.
//
// Membaca tarif_payroll, memilih versi BPJS untuk Februari dan Maret 2026,
// lalu membandingkan komponen BPJS_JP pada dua periode itu.

import assert from "node:assert/strict";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-21 hanya boleh dijalankan terhadap database lokal.",
);

pasangPemuatTs();
const { hitungPayroll } = await import(
  "../src/modules/penggajian/payroll/hitung.ts"
);
const { susunTabelTarif, versiBerlaku } = await import(
  "../src/modules/penggajian/payroll/tarif.ts"
);

const client = new Client({ connectionString: DB_URL });
await client.connect();

try {
  const rows = (
    await client.query(
      "select jenis, versi, berlaku_dari::text, sumber, contoh, nilai from public.tarif_payroll order by jenis, berlaku_dari",
    )
  ).rows;
  assert.equal(rows.length, 5);

  const tarif = susunTabelTarif(rows);
  assert.equal(tarif.ter.length, 1);
  assert.equal(tarif.bpjs.length, 2);
  assert.equal(tarif.lemburHariKerja.length, 1);
  assert.equal(tarif.perusahaan.length, 1);

  const februari = versiBerlaku(tarif.bpjs, "2026-02-28");
  const maret = versiBerlaku(tarif.bpjs, "2026-03-01");
  assert.equal(februari?.versi, "BPJS-2025-03");
  assert.equal(maret?.versi, "BPJS-2026-03");

  const karyawan = {
    id: "uji-21",
    nama: "Karyawan Uji",
    nik: "3273010101010001",
    departemen: "Produksi",
    jabatanKode: "TANPA_TUNJANGAN",
    ptkpKode: "TK/0",
    tanggalMasuk: "2025-01-01",
    tanggalKeluar: null,
    gajiPokok: 11_000_000,
    hariHadir: 20,
    hariAlpha: 0,
    adaPresensiTervalidasi: true,
    lembur: [],
  };

  const periode = (mulai, selesai, nama) => ({
    id: `uji-${nama}`,
    nama,
    mulai,
    selesai,
    status: "DRAFT_TERHITUNG",
    riwayat: [],
    otorisasi: [],
    validasi: [],
    pengembalian: null,
  });

  const hitungFeb = hitungPayroll(
    periode("2026-02-01", "2026-02-28", "Februari 2026"),
    [karyawan],
    tarif,
  );
  const hitungMar = hitungPayroll(
    periode("2026-03-01", "2026-03-31", "Maret 2026"),
    [karyawan],
    tarif,
  );
  assert.equal(hitungFeb.ok, true, hitungFeb.ok ? "" : hitungFeb.message);
  assert.equal(hitungMar.ok, true, hitungMar.ok ? "" : hitungMar.message);

  assert.equal(hitungFeb.data.versiTarif.tarif_bpjs, "BPJS-2025-03");
  assert.equal(hitungMar.data.versiTarif.tarif_bpjs, "BPJS-2026-03");

  const jpFeb = hitungFeb.data.baris[0].komponen.find((k) => k.kode === "BPJS_JP");
  const jpMar = hitungMar.data.baris[0].komponen.find((k) => k.kode === "BPJS_JP");
  assert.equal(jpFeb?.nilai, 105_474);
  assert.equal(jpMar?.nilai, 110_000);

  console.log("[PASS] tabel tarif berisi 5 versi dengan sumber");
  console.log("[PASS] Februari memakai BPJS-2025-03, Maret memakai BPJS-2026-03");
  console.log("[PASS] batas upah JP berbeda menghasilkan komponen berbeda");
  console.log("[dataset] verifikasi issue 21 lulus");
} finally {
  await client.end();
}
