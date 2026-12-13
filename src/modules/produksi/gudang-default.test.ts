import assert from "node:assert/strict";
import test from "node:test";

import {
  pilihGudangSumberBahan,
  pilihGudangTujuanBarangJadi,
  type GudangPilihan,
} from "./gudang-default.ts";

const BARANG_JADI: GudangPilihan = { id: "gudang-jadi", kode: "GDG-01", nama: "Gudang Barang Jadi" };
const BAHAN_BAKU: GudangPilihan = { id: "gudang-bahan", kode: "GDG-02", nama: "Gudang Bahan Baku" };
const CADANGAN: GudangPilihan = { id: "gudang-cadangan", kode: "GDG-03", nama: "Gudang Cadangan" };
const GUDANG = [BARANG_JADI, BAHAN_BAKU, CADANGAN];

test("gudang sumber memilih gudang yang menyimpan komponen, bukan urutan pertama", () => {
  const sumber = pilihGudangSumberBahan(GUDANG, [
    { gudang_id: BAHAN_BAKU.id, qtyTon: 50.0 },
  ], 10);
  assert.equal(sumber, BAHAN_BAKU.id);
});

test("gudang sumber mendahulukan saldo yang mencukupi kebutuhan", () => {
  const sumber = pilihGudangSumberBahan(GUDANG, [
    { gudang_id: BAHAN_BAKU.id, qtyTon: 50.0 },
    { gudang_id: CADANGAN.id, qtyTon: 200.0 },
  ], 100);
  assert.equal(sumber, CADANGAN.id);
});

test("gudang sumber memakai nama/id sebagai tie-breaker deterministik", () => {
  const sumber = pilihGudangSumberBahan(
    [CADANGAN, BAHAN_BAKU],
    [
      { gudang_id: CADANGAN.id, qtyTon: 200.0 },
      { gudang_id: BAHAN_BAKU.id, qtyTon: 200.0 },
    ],
    100,
  );
  assert.equal(sumber, BAHAN_BAKU.id);
});

test("tanpa saldo yang cukup, gudang sumber memakai saldo terbesar", () => {
  const sumber = pilihGudangSumberBahan(GUDANG, [
    { gudang_id: BAHAN_BAKU.id, qtyTon: 20.0 },
    { gudang_id: CADANGAN.id, qtyTon: 70.0 },
  ], 100);
  assert.equal(sumber, CADANGAN.id);
});

test("tanpa stok sama sekali, gudang sumber jatuh ke gudang bahan lalu urutan nama/id", () => {
  assert.equal(pilihGudangSumberBahan(GUDANG, [], 100), BAHAN_BAKU.id);
  assert.equal(
    pilihGudangSumberBahan([BARANG_JADI, CADANGAN], [], 100),
    BARANG_JADI.id,
  );
  assert.equal(pilihGudangSumberBahan([], [], 100), null);
});

test("gudang tujuan barang jadi memilih gudang yang sudah menyimpan produk jadi", () => {
  const tujuan = pilihGudangTujuanBarangJadi(GUDANG, [
    { gudang_id: BARANG_JADI.id, qty: 120.0 },
  ]);
  assert.equal(tujuan, BARANG_JADI.id);
});

test("gudang tujuan barang jadi memakai saldo terbesar bila lebih dari satu gudang", () => {
  const tujuan = pilihGudangTujuanBarangJadi(GUDANG, [
    { gudang_id: CADANGAN.id, qty: 30.0 },
    { gudang_id: BARANG_JADI.id, qty: 120.0 },
  ]);
  assert.equal(tujuan, BARANG_JADI.id);
});

test("gudang tujuan barang jadi fallback ke nama gudang barang jadi bila belum ada saldo", () => {
  assert.equal(pilihGudangTujuanBarangJadi(GUDANG, []), BARANG_JADI.id);
  assert.equal(pilihGudangTujuanBarangJadi([BAHAN_BAKU, CADANGAN], []), null);
});

test("saldo produk jadi ber-satuan lembar dipakai apa adanya, tanpa konversi ton", () => {
  const tujuan = pilihGudangTujuanBarangJadi(GUDANG, [
    { gudang_id: BARANG_JADI.id, qty: 1340 },
  ]);
  assert.equal(tujuan, BARANG_JADI.id);
});
