import assert from "node:assert/strict";
import test from "node:test";

import { parseTarifPpn, tarifUntukTanggal } from "./calc.ts";

test("mengubah tarif persen menjadi pecahan", () => {
  assert.deepEqual(parseTarifPpn(11), { valid: true, nilai: 0.11 });
  assert.deepEqual(parseTarifPpn("12.00"), { valid: true, nilai: 0.12 });
});

test("tarif yang belum ada menjadi null, bukan tarif cadangan", () => {
  assert.deepEqual(parseTarifPpn(null), { valid: true, nilai: null });
  assert.deepEqual(parseTarifPpn(undefined), { valid: true, nilai: null });
});

test("tarif rusak ditandai tidak valid", () => {
  assert.deepEqual(parseTarifPpn("bukan-angka"), { valid: false, nilai: null });
});

test("memilih tarif yang berlaku pada tanggal dokumen", () => {
  const versi = [
    { berlakuMulai: "2022-04-01", tarif: 0.11 },
    { berlakuMulai: "2026-07-01", tarif: 0.12 },
  ];
  assert.equal(tarifUntukTanggal(versi, "2026-06-15"), 0.11);
  assert.equal(tarifUntukTanggal(versi, "2026-08-15"), 0.12);
  assert.equal(tarifUntukTanggal(versi, "2022-04-01"), 0.11);
  assert.equal(tarifUntukTanggal(versi, "2020-01-01"), null);
});
