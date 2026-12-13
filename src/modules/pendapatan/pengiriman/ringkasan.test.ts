import assert from "node:assert/strict";
import test from "node:test";

import { ringkasanPerSatuan } from "./ringkasan.ts";

test("ringkasan pengiriman dikelompokkan per satuan", () => {
  const hasil = ringkasanPerSatuan([
    { qty: 2, satuanKode: "LMB" },
    { qty: 3, satuanKode: "KG" },
    { qty: 4, satuanKode: "LMB" },
  ]);
  assert.deepEqual(hasil, [
    { satuanKode: "KG", qty: 3 },
    { satuanKode: "LMB", qty: 6 },
  ]);
});
