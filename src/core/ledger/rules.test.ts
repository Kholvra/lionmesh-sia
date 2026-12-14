import assert from "node:assert/strict";
import test from "node:test";

import { kelompokAkun } from "./rules.ts";

test("603 dan 703 diklasifikasikan sebagai beban, bukan akun tak dikenal", () => {
  assert.equal(kelompokAkun("selisih_pembulatan"), "beban");
  assert.equal(kelompokAkun("kerugian_produksi_abnormal"), "beban");
});

test("BPJS pemberi kerja masuk beban dan liabilitas", () => {
  assert.equal(kelompokAkun("beban_bpjs_pemberi_kerja"), "beban");
  assert.equal(kelompokAkun("utang_bpjs_pemberi_kerja"), "kewajiban");
});

test("PPN masukan adalah aset dan PPN keluaran adalah kewajiban", () => {
  assert.equal(kelompokAkun("ppn_masukan"), "aset");
  assert.equal(kelompokAkun("ppn_keluaran"), "kewajiban");
});
