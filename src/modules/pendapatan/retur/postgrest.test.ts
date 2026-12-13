import assert from "node:assert/strict";
import test from "node:test";

import { RELASI_GUDANG_RETUR, RELASI_PRODUK_RETUR } from "./postgrest.ts";

test("relasi retur memakai kolom dan FK produk yang benar", () => {
  assert.equal(
    RELASI_PRODUK_RETUR,
    "produk:produk_id ( kode, nama, satuan:satuan_dasar_id ( kode ) )",
  );
  assert.equal(RELASI_GUDANG_RETUR, "gudang:gudang_id ( nama )");
  assert.equal(RELASI_PRODUK_RETUR.includes("kode_produk"), false);
  assert.equal(RELASI_PRODUK_RETUR.includes("satuan:satuan_id"), false);
});
