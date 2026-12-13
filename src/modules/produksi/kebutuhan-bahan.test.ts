import assert from "node:assert/strict";
import test from "node:test";

import { hitungKebutuhanSemuaKomponen } from "./kebutuhan-bahan.ts";

const BOM = {
  toleransiScrap: "2%",
  komponenKode: "WR-65",
  komponenList: [
    { produkId: "wr", kode: "WR-65", nama: "Wire rod", qtyPerUnit: 3.4, satuanId: "kg", satuanKode: "KG" },
    { produkId: "zn", kode: "ZN-01", nama: "Zinc", qtyPerUnit: 0.09, satuanId: "kg", satuanKode: "KG" },
    { produkId: "fl", kode: "FL-01", nama: "Flux las", qtyPerUnit: 0.02, satuanId: "kg", satuanKode: "KG" },
    { produkId: "pk", kode: "PK-01", nama: "Kawat pengikat", qtyPerUnit: 0.05, satuanId: "kg", satuanKode: "KG" },
  ],
};

test("semua komponen BOM dihitung, bukan hanya urutan pertama", () => {
  const hasil = hitungKebutuhanSemuaKomponen(
    200,
    BOM,
    new Map([
      ["wr", 2],
      ["zn", 0.1],
      ["fl", 0],
      ["pk", 0.1],
    ]),
  );
  assert.equal(hasil.length, 4);
  assert.deepEqual(hasil.map((item) => item.komponenKode), ["WR-65", "ZN-01", "FL-01", "PK-01"]);
  assert.ok(Math.abs((hasil[0]?.totalKg ?? 0) - 693.6) < 1e-9);
  assert.equal(hasil[2]?.kekuranganTon !== 0, true);
});
