import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const SUMBER = readFileSync(new URL("./detail-screen.tsx", import.meta.url), "utf8");

test("ringkasan QC baca-saja tampil saat tidak ada form tulis", () => {
  assert.match(SUMBER, /tampilRingkasanQc/);
  assert.match(SUMBER, /Boolean\(hasilTerakhir\?\.qc\) && !bisaCatat && !tampilQc && !tampilTerima/);
  assert.match(SUMBER, /Hasil QC/);
  assert.match(SUMBER, /Jumlah diproses/);
});

test("ringkasan memberi langkah berikutnya untuk QC lulus dan selesai", () => {
  assert.match(SUMBER, /login sebagai Gudang untuk menerima barang jadi/);
  assert.match(SUMBER, /Perintah produksi selesai dan barang jadi sudah diterima/);
});
