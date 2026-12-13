import assert from "node:assert/strict";
import test from "node:test";

import {
  gudangUntukPo,
  klasifikasiPo,
  kategoriDariTipeProduk,
} from "./gudang.ts";

const GUDANG = [
  { id: "bahan", nama: "Gudang Bahan Baku", kategori: "BAHAN" as const },
  { id: "jadi", nama: "Gudang Barang Jadi", kategori: "JADI" as const },
  { id: "umum", nama: "Gudang Umum", kategori: "UMUM" as const },
];

test("bahan ke gudang BAHAN/UMUM dan barang jadi ke JADI/UMUM", () => {
  assert.deepEqual(gudangUntukPo(GUDANG, "BAHAN").map((g) => g.id), ["bahan", "umum"]);
  assert.deepEqual(gudangUntukPo(GUDANG, "JADI").map((g) => g.id), ["jadi", "umum"]);
});

test("PO campuran ditolak sebagai satu penerimaan", () => {
  assert.equal(klasifikasiPo(["bahan", "barang_jadi"]), "CAMPURAN");
  assert.equal(gudangUntukPo(GUDANG, "CAMPURAN").length, 0);
});

test("tipe produk dipetakan ke kategori gudang", () => {
  assert.equal(kategoriDariTipeProduk("bahan"), "BAHAN");
  assert.equal(kategoriDariTipeProduk("barang_jadi"), "JADI");
});
