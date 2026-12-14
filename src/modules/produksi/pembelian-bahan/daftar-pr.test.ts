import assert from "node:assert/strict";
import test from "node:test";

import { jumlahTonBarisPr, statusTabPr } from "./daftar-pr.ts";

const SATUAN = new Map([
  ["kg-id", "KG"],
  ["ton-id", "TON"],
  ["pcs-id", "PCS"],
]);

test("daftar Produksi menyembunyikan PR DIBATALKAN dan DITOLAK", () => {
  assert.equal(statusTabPr("DIBATALKAN"), null);
  assert.equal(statusTabPr("DITOLAK"), null);
});

test("status aktif tetap masuk tab yang tepat", () => {
  assert.equal(statusTabPr("DIPERIKSA"), "DIPERIKSA_PURCHASING");
  assert.equal(statusTabPr("DIAJUKAN"), "DIPERIKSA_PURCHASING");
  assert.equal(statusTabPr("DISETUJUI"), "MENUNGGU_PEMBELIAN");
  assert.equal(statusTabPr("SELESAI"), "DIKELUARKAN");
  assert.equal(statusTabPr("TERKIRIM"), "DIKELUARKAN");
});

test("qty baris dikonversi per satuan sebelum dijumlahkan menjadi ton", () => {
  assert.equal(
    jumlahTonBarisPr([{ qty: "4200.0000", satuan_id: "kg-id" }], SATUAN),
    4.2,
  );
  assert.equal(
    jumlahTonBarisPr(
      [
        { qty: "4200.0000", satuan_id: "kg-id" },
        { qty: "1.0000", satuan_id: "ton-id" },
      ],
      SATUAN,
    ),
    5.2,
  );
  assert.equal(jumlahTonBarisPr([], SATUAN), 0);
});

test("permintaan dengan satuan campuran tidak menampilkan total ton parsial", () => {
  assert.equal(
    jumlahTonBarisPr(
      [
        { qty: "4200.0000", satuan_id: "kg-id" },
        { qty: "10", satuan_id: "pcs-id" },
      ],
      SATUAN,
    ),
    null,
  );
});
