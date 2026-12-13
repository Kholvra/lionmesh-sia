import assert from "node:assert/strict";
import test from "node:test";

import type { BomItem } from "@/modules/produksi/bom-produk/types";
import { hitungKebutuhanBahan } from "./kebutuhan-bahan.ts";
import {
  konversiStokKeTon,
  konversiStokTeksKeTon,
  konversiTonKeQtySatuan,
} from "./satuan-stok.ts";

const FL_01: BomItem = {
  id: "bom-versi-fl",
  bomId: "bom-fl",
  produkId: "produk-jadi",
  produkNama: "Mesh kari tipe 3",
  produkKode: "MK-KARI-03",
  produkSatuanKode: "LMB",
  versiNumber: 76,
  berlakuDari: "12 Des 2026",
  berlakuDariISO: "2026-12-12",
  toleransiScrap: "2%",
  toleransiReject: "1%",
  jumlahPerLembarKg: 30,
  komponenKode: "FL-01",
  komponenNama: "Flux las",
  komponenProdukId: "produk-fl",
  satuanId: "satuan-kg",
  satuanKode: "KG",
  status: "BERLAKU",
};

test("stok KG dikonversi ke ton tepat sekali di batas bersama", () => {
  assert.equal(konversiStokKeTon(1900.93, "KG"), 1.90093);
  assert.equal(konversiStokTeksKeTon("1900.9300", "kg"), 1.90093);
  assert.equal(konversiStokKeTon(500, "TON"), 500);
  assert.equal(konversiStokKeTon(500_000, "G"), 0.5);
  assert.equal(konversiStokKeTon(10, "PCS"), null);
});

test("kasus FL-01: tersedia 1,9 ton dan kekurangan 4,2 ton, bukan 1.900,9 ton", () => {
  const stokTon = konversiStokTeksKeTon("1900.9300", "KG");
  const kebutuhan = hitungKebutuhanBahan(200, FL_01, stokTon);
  assert.ok(kebutuhan);
  assert.equal(kebutuhan.totalKg, 6120);
  assert.equal(kebutuhan.totalTon, 6.12);
  assert.equal(kebutuhan.stokTersediaTon, 1.90093);
  assert.ok(Math.abs(kebutuhan.kekuranganTon - 4.21907) < 1e-9);
  assert.equal(kebutuhan.isKurang, true);
  assert.equal(kebutuhan.tersediaTonText, "1,9 ton");
  assert.equal(kebutuhan.kekuranganText, "4,2 ton");
});

test("komponen ber-satuan TON memakai saldo apa adanya", () => {
  const stokTon = konversiStokTeksKeTon("1.90093", "TON");
  const kebutuhan = hitungKebutuhanBahan(200, FL_01, stokTon);
  assert.ok(kebutuhan);
  assert.equal(kebutuhan.stokTersediaTon, 1.90093);
  assert.equal(kebutuhan.kekuranganText, "4,2 ton");
});

test("input ton dikonversi ke satuan komponen untuk submit", () => {
  assert.equal(konversiTonKeQtySatuan(4.2, "KG"), "4200");
  assert.equal(konversiTonKeQtySatuan(4.2, "TON"), "4.2");
  assert.equal(konversiTonKeQtySatuan(4.2, "G"), "4200000");
  assert.equal(konversiTonKeQtySatuan(0.5, "KG"), "500");
  assert.equal(konversiTonKeQtySatuan(4.2, "PCS"), null);
});

test("Ajukan Pembelian Bahan: 4,2 ton KG tersimpan 4200, TON tetap 4,2", () => {
  assert.equal(konversiTonKeQtySatuan(4.2, "KG"), "4200");
  assert.equal(konversiTonKeQtySatuan(4.2, "TON"), "4.2");
});

test("Keluarkan bahan: 0,5 ton KG tersimpan 500", () => {
  assert.equal(konversiTonKeQtySatuan(0.5, "KG"), "500");
});
