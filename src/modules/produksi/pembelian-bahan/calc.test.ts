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

test("nilai kosong atau bukan angka tetap ditolak", () => {
  assert.ok(Number.isNaN(parseTonInput("")));
  assert.ok(Number.isNaN(parseTonInput("empat ton")));
});
