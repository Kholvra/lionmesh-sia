import assert from "node:assert/strict";
import test from "node:test";

import type { BomItem } from "@/modules/produksi/bom-produk/types";
import {
  formSpkDapatDitampilkan,
  hitungKebutuhanBahanPratinjau,
} from "./form-state.ts";

const BOM: BomItem = {
  id: "bom-versi-1",
  bomId: "bom-1",
  produkId: "produk-1",
  produkNama: "Mesh kari tipe 1",
  produkKode: "MK-KARI-01",
  produkSatuanKode: "LMB",
  versiNumber: 65,
  berlakuDari: "7 Nov 2026",
  berlakuDariISO: "2026-11-07",
  toleransiScrap: "2%",
  toleransiReject: "1%",
  jumlahPerLembarKg: 3.4,
  komponenKode: "WR-65",
  komponenNama: "Wire rod 6,5 mm",
  komponenProdukId: "bahan-1",
  satuanId: "satuan-1",
  satuanKode: "KG",
  status: "BERLAKU",
};

test("form SPK tetap tampil saat jumlah kosong walau pratinjau kebutuhan masih kosong", () => {
  // Regression for orca-096: the form gate only depends on an effective BOM,
  // never on the quantity-derived material preview.
  assert.equal(formSpkDapatDitampilkan([BOM]), true);
  assert.equal(hitungKebutuhanBahanPratinjau("", BOM, 10), null);
  assert.equal(hitungKebutuhanBahanPratinjau("0", BOM, 10), null);
});

test("empty state versi BOM hanya dipakai bila daftar BOM berlaku benar-benar kosong", () => {
  assert.equal(formSpkDapatDitampilkan([]), false);
});

test("pratinjau kebutuhan muncul kembali setelah jumlah valid diisi", () => {
  const kebutuhan = hitungKebutuhanBahanPratinjau("120 lembar", BOM, 0.1);
  assert.ok(kebutuhan);
  assert.equal(Math.round(kebutuhan.totalKg * 100) / 100, 416.16);
  assert.equal(kebutuhan.isKurang, true);
});
