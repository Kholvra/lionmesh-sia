import assert from "node:assert/strict";
import test from "node:test";

import { adaPenerimaanQcLulus } from "./terima-bahan.ts";

const PRS = [{ dokumenId: "pr1", woId: "wo1" }];
const POS = [{ dokumenId: "po1", permintaanId: "pr1" }];

test("penerimaan QC lulus pada rantai PR/PO SPK membuka TERIMA_BAHAN", () => {
  assert.equal(
    adaPenerimaanQcLulus(PRS, POS, [{ poId: "po1", status: "QC_LULUS" }], "wo1"),
    true,
  );
});

test("tanpa penerimaan QC lulus tetap ditolak", () => {
  assert.equal(
    adaPenerimaanQcLulus(PRS, POS, [{ poId: "po1", status: "DITERIMA" }], "wo1"),
    false,
  );
  assert.equal(adaPenerimaanQcLulus(PRS, POS, [], "wo1"), false);
  assert.equal(
    adaPenerimaanQcLulus(PRS, POS, [{ poId: "po-lain", status: "QC_LULUS" }], "wo1"),
    false,
  );
});
