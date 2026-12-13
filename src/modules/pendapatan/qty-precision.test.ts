import assert from "node:assert/strict";
import test from "node:test";

import { pengirimanItemSchema } from "./pengiriman/schema.ts";
import { pesananItemSchema } from "./pesanan/schema.ts";
import { createReturItemSchema, qcReturItemSchema } from "./retur/schema.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const ID3 = "33333333-3333-4333-8333-333333333333";

test("qty pesanan dibatasi 4 desimal", () => {
  const ok = pesananItemSchema.safeParse({ produkId: ID, qty: 1.2345, hargaSatuan: 0, diskonPersen: 0 });
  const bad = pesananItemSchema.safeParse({ produkId: ID, qty: 1.23456, hargaSatuan: 0, diskonPersen: 0 });
  assert.equal(ok.success, true);
  assert.equal(bad.success, false);
});

test("qty pengiriman dan retur dibatasi 4 desimal", () => {
  assert.equal(
    pengirimanItemSchema.safeParse({ pesananItemId: ID, produkId: ID2, gudangId: ID3, qty: 1.23456 }).success,
    false,
  );
  assert.equal(
    createReturItemSchema.safeParse({ fakturItemId: ID, qtyRetur: 1.23456 }).success,
    false,
  );
  assert.equal(
    qcReturItemSchema.safeParse({ itemId: ID, qtyLulus: 1.23456 }).success,
    false,
  );
});
