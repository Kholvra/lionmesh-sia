import assert from "node:assert/strict";
import test from "node:test";

import { kelompokAkun } from "./rules.ts";

test("603 dan 703 diklasifikasikan sebagai beban, bukan akun tak dikenal", () => {
  assert.equal(kelompokAkun("selisih_pembulatan"), "beban");
  assert.equal(kelompokAkun("kerugian_produksi_abnormal"), "beban");
});
