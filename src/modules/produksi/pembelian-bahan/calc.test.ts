import assert from "node:assert/strict";
import test from "node:test";

import type { BomItem } from "@/modules/produksi/bom-produk/types";
import { hitungKebutuhanBahan } from "../kebutuhan-bahan.ts";
import { konversiStokTeksKeTon } from "../satuan-stok.ts";
import { jumlahMelebihiKekurangan, parseTonInput } from "./calc.ts";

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

test("form pembelian menerima default 4,2 ton dan menolak di atas kekurangan", () => {
  const stokTon = konversiStokTeksKeTon("1900.9300", "KG");
  const kebutuhan = hitungKebutuhanBahan(200, FL_01, stokTon);
  assert.ok(kebutuhan);

  const jumlahDefault = parseTonInput(kebutuhan.kekuranganText);
  assert.equal(jumlahDefault, 4.2);
  assert.equal(
    jumlahMelebihiKekurangan(jumlahDefault, kebutuhan.kekuranganTon),
    false,
  );
  assert.equal(
    jumlahMelebihiKekurangan(parseTonInput("4,3 ton"), kebutuhan.kekuranganTon),
    true,
  );
});

test("default tetap valid saat kekurangan dibulatkan ke atas (482,29127 → 482,3)", () => {
  const WR_65: BomItem = {
    ...FL_01,
    jumlahPerLembarKg: 4.1,
    komponenKode: "WR-65",
    komponenNama: "Wire rod 6,5 mm",
  };
  const stokTon = konversiStokTeksKeTon("19548.7300", "KG");
  const kebutuhan = hitungKebutuhanBahan(120000, WR_65, stokTon);
  assert.ok(kebutuhan);
  assert.equal(kebutuhan.kekuranganText, "482,3 ton");
  assert.ok(Math.abs(kebutuhan.kekuranganTon - 482.29127) < 1e-6);

  const jumlahDefault = parseTonInput(kebutuhan.kekuranganText);
  assert.equal(jumlahDefault, 482.3);
  assert.equal(
    jumlahMelebihiKekurangan(jumlahDefault, kebutuhan.kekuranganTon),
    false,
  );
  assert.equal(
    jumlahMelebihiKekurangan(parseTonInput("482,4"), kebutuhan.kekuranganTon),
    true,
  );
});

test("nilai kosong atau bukan angka tetap ditolak", () => {
  assert.ok(Number.isNaN(parseTonInput("")));
  assert.ok(Number.isNaN(parseTonInput("empat ton")));
});
