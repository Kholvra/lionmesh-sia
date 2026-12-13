import assert from "node:assert/strict";
import test from "node:test";

import { sisaQtyDesimal } from "./qty.ts";

test("sisa qty PO memakai desimal, bukan float", () => {
  assert.equal(sisaQtyDesimal("4.2", ["1.4", "2.8"]), "0");
  assert.equal(sisaQtyDesimal("4.2000", ["1.4", "2.8"]), "0");
  assert.equal(sisaQtyDesimal("10", ["3.25", "1.5"]), "5.25");
});
