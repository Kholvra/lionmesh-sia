import assert from "node:assert/strict";
import test from "node:test";

import { parseTarifPpn } from "./calc.ts";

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
