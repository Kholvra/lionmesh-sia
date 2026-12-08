#!/usr/bin/env node
// ISSUE-22 — BPJS pemberi kerja dihitung dan dijurnal terpisah.
//
// Menjalankan hitungPayroll dengan tarif dari DB, lalu menyusun jurnal akrual:
// beban pemberi kerja, utang pemberi kerja, dan utang BPJS pekerja.

import assert from "node:assert/strict";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-22 hanya boleh dijalankan terhadap database lokal.",
);

pasangPemuatTs();
const { hitungPayroll } = await import("../src/modules/penggajian/payroll/hitung.ts");
const { susunTabelTarif, versiBerlaku } = await import("../src/modules/penggajian/payroll/tarif.ts");
const { susunBarisAkrual } = await import("../src/modules/penggajian/jurnal/rules.ts");
const { kelompokAkun } = await import("../src/core/ledger/rules.ts");

const client = new Client({ connectionString: DB_URL });
await client.connect();

try {
  const rows = (
    await client.query(
      "select jenis, versi, berlaku_dari::text, sumber, contoh, nilai from public.tarif_payroll order by jenis, berlaku_dari",
    )
  ).rows;
  const tarif = susunTabelTarif(rows);
  const bpjs = versiBerlaku(tarif.bpjs, "2026-06-30");
  assert.ok(bpjs);
  assert.equal(typeof bpjs.nilai.jhtPemberiKerjaPersen, "number");

  const akun = (
    await client.query(
      "select peran from public.akun where peran in ('utang_bpjs_pemberi_kerja','beban_bpjs_pemberi_kerja') order by peran",
    )
  ).rows.map((row) => row.peran);
  assert.deepEqual(akun, ["beban_bpjs_pemberi_kerja", "utang_bpjs_pemberi_kerja"]);
  assert.equal(kelompokAkun("beban_bpjs_pemberi_kerja"), "beban");
  assert.equal(kelompokAkun("utang_bpjs_pemberi_kerja"), "kewajiban");

  const periode = {
    id: "uji-22",
    nama: "Periode 2026-06",
    mulai: "2026-06-01",
    selesai: "2026-06-30",
    status: "DRAFT_TERHITUNG",
    riwayat: [],
    otorisasi: [],
    validasi: [],
    pengembalian: null,
  };
  const karyawan = {
    id: "uji-22-karyawan",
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

  const hitung = hitungPayroll(periode, [karyawan], tarif);
  assert.equal(hitung.ok, true, hitung.ok ? "" : hitung.message);
  const baris = hitung.data.baris[0];
  const pemberi = baris.komponen.filter((k) => k.jenis === "pemberi_kerja");
  const employeeBpjs = baris.komponen
    .filter((k) => k.jenis === "kurang" && k.kode.startsWith("BPJS_"))
    .reduce((total, k) => total + k.nilai, 0);
  assert.equal(pemberi.length, 5);
  assert.ok(pemberi.every((k) => k.nilai > 0));
  assert.ok(pemberi.reduce((total, k) => total + k.nilai, 0) > 0);

  const sumber = {
    karyawanId: baris.karyawanId,
    nama: baris.nama,
    nik: baris.nik,
    departemen: baris.departemen,
    tipe: "PRODUKSI",
    komponen: baris.komponen.map((k) => ({
      kode: k.kode,
      jenis: k.jenis,
      nilai: String(k.nilai),
      nilaiMentah: String(k.nilaiMentah),
    })),
  };
  const jurnal = susunBarisAkrual([sumber]);
  assert.equal(jurnal.ok, true, jurnal.ok ? "" : jurnal.message);
  const cari = (peran) => jurnal.data.find((k) => k.akunPeran === peran);
  const totalPemberi = pemberi.reduce((total, k) => total + k.nilai, 0);
  assert.equal(Number(cari("beban_bpjs_pemberi_kerja").debit), totalPemberi);
  assert.equal(Number(cari("utang_bpjs_pemberi_kerja").kredit), totalPemberi);
  assert.equal(Number(cari("utang_bpjs").kredit), employeeBpjs);
  assert.equal(
    jurnal.data.reduce((total, k) => total + Number(k.debit), 0),
    jurnal.data.reduce((total, k) => total + Number(k.kredit), 0),
  );

  console.log("[PASS] tarif BPJS pemberi kerja tersedia dari tabel");
  console.log("[PASS] lima komponen pemberi kerja dihitung terpisah dari gaji bersih");
  console.log("[PASS] jurnal: beban pemberi kerja = utang pemberi kerja; utang BPJS pekerja terpisah");
  console.log("[dataset] verifikasi issue 22 lulus");
} finally {
  await client.end();
}
