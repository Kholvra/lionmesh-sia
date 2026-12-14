import assert from "node:assert/strict";
import test from "node:test";

import {
  labelPemicu,
  labelSumberTampil,
  labelTipeSumber,
  nomorSumberTampil,
} from "./sumber.ts";

test("label sumber menyembunyikan UUID batch transfer lama", () => {
  assert.equal(
    labelSumberTampil("PEMBAYARAN_GAJI", "6a439cfd-c025-485e-a79e-8447bb7af8b8"),
    "Pembayaran gaji",
  );
});

test("label sumber tetap menampilkan nomor dokumen", () => {
  assert.equal(
    labelSumberTampil("AKRUAL_GAJI", "PERIODE_GAJI/2026/06/0001"),
    "Akrual gaji · PERIODE_GAJI/2026/06/0001",
  );
});

test("koreksi dari UUID lama tetap terbaca sebagai koreksi", () => {
  assert.equal(
    labelSumberTampil(
      "PEMBAYARAN_GAJI",
      "6a439cfd-c025-485e-a79e-8447bb7af8b8-KOREKSI",
    ),
    "Pembayaran gaji · koreksi",
  );
});

test("nomor sumber kosong untuk UUID agar sel tabel memakai tanda pisah", () => {
  assert.equal(
    nomorSumberTampil("PEMBAYARAN_GAJI", "6a439cfd-c025-485e-a79e-8447bb7af8b8"),
    null,
  );
  assert.equal(
    nomorSumberTampil("AKRUAL_GAJI", "PERIODE_GAJI/2026/06/0001"),
    "PERIODE_GAJI/2026/06/0001",
  );
});

test("kode sumber dan pemicu tampil sebagai kalimat Indonesia", () => {
  assert.equal(labelTipeSumber("PEMBAYARAN_GAJI"), "Pembayaran gaji");
  assert.equal(labelTipeSumber("KODE_BARU"), "Kode baru");
  assert.equal(labelPemicu("BAYAR_GAJI"), "Bayar gaji");
  assert.equal(labelPemicu("SALDO_AWAL"), "Saldo awal");
});

test("pemicu teks bebas tidak diubah", () => {
  assert.equal(
    labelPemicu("Barang jadi diterima WO/2026/12/0017"),
    "Barang jadi diterima WO/2026/12/0017",
  );
});
