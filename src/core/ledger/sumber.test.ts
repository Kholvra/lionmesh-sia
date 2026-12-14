import assert from "node:assert/strict";
import test from "node:test";

import { labelSumberTampil, nomorSumberTampil } from "./sumber.ts";

test("label sumber menyembunyikan UUID batch transfer lama", () => {
  assert.equal(
    labelSumberTampil("PEMBAYARAN_GAJI", "6a439cfd-c025-485e-a79e-8447bb7af8b8"),
    "PEMBAYARAN_GAJI",
  );
});

test("label sumber tetap menampilkan nomor dokumen", () => {
  assert.equal(
    labelSumberTampil("AKRUAL_GAJI", "PERIODE_GAJI/2026/06/0001"),
    "AKRUAL_GAJI · PERIODE_GAJI/2026/06/0001",
  );
});

test("koreksi dari UUID lama tetap terbaca sebagai koreksi", () => {
  assert.equal(
    labelSumberTampil(
      "PEMBAYARAN_GAJI",
      "6a439cfd-c025-485e-a79e-8447bb7af8b8-KOREKSI",
    ),
    "PEMBAYARAN_GAJI · koreksi",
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
