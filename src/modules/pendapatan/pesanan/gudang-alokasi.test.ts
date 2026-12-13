import assert from "node:assert/strict";
import test from "node:test";

import { pilihGudangAlokasi } from "./gudang-alokasi.ts";
import type { KetersediaanBarisInfo } from "./types.ts";

const GUDANG = [
  { id: "g1", kode: "GDG-01", nama: "Gudang Barang Jadi" },
  { id: "g2", kode: "GDG-02", nama: "Gudang Bahan Baku" },
  { id: "g3", kode: "GDG-03", nama: "Gudang Umum" },
];

function baris(
  sisa: number,
  tersedia: Record<string, number>,
): KetersediaanBarisInfo {
  return {
    pesananItemId: "item-1",
    produkId: "produk-1",
    produkKode: "MK-KARI-03",
    produkNama: "Mesh kari tipe 3",
    satuanKode: "LMB",
    qtyDiminta: sisa,
    qtyTeralokasi: 0,
    qtySisaKebutuhan: sisa,
    tersediaPerGudang: Object.fromEntries(
      Object.entries(tersedia).map(([id, qty]) => [
        id,
        { saldoQty: qty, alokasiAktifQty: 0, tersediaQty: qty },
      ]),
    ),
  };
}

test("memilih satu-satunya gudang yang berstok", () => {
  assert.equal(pilihGudangAlokasi(baris(100, { g1: 250 }), GUDANG), "g1");
});

test("memilih gudang yang menutupi sisa kebutuhan", () => {
  assert.equal(
    pilihGudangAlokasi(baris(100, { g1: 40, g2: 120, g3: 80 }), GUDANG),
    "g2",
  );
});

test("bila tak ada yang menutupi, pilih tersedia terbesar", () => {
  assert.equal(
    pilihGudangAlokasi(baris(500, { g1: 40, g2: 120, g3: 80 }), GUDANG),
    "g2",
  );
});

test("tanpa stok di semua gudang, biarkan kosong", () => {
  assert.equal(pilihGudangAlokasi(baris(100, { g1: 0, g2: 0 }), GUDANG), "");
  assert.equal(pilihGudangAlokasi(baris(100, {}), GUDANG), "");
});

test("tie-break deterministik memakai kode lalu id", () => {
  const urutTerbalik = [...GUDANG].reverse();
  assert.equal(
    pilihGudangAlokasi(baris(100, { g2: 100, g3: 100 }), urutTerbalik),
    "g2",
  );
});
