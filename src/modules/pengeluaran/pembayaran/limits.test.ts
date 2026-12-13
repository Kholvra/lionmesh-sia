import assert from "node:assert/strict";
import test from "node:test";

import {
  MAKS_BUKTI_BYTE,
  PESAN_BUKTI_TIPE,
  PESAN_BUKTI_UKURAN,
  pesanGagalUnggah,
  validasiBerkasBukti,
} from "./limits.ts";

test("batas bukti transfer 5 MB dan tipe yang diizinkan", () => {
  assert.equal(validasiBerkasBukti({ size: MAKS_BUKTI_BYTE, type: "image/png" }), null);
  assert.equal(
    validasiBerkasBukti({ size: MAKS_BUKTI_BYTE + 1, type: "image/png" }),
    PESAN_BUKTI_UKURAN,
  );
  assert.equal(
    validasiBerkasBukti({ size: 1024, type: "text/plain" }),
    PESAN_BUKTI_TIPE,
  );
});

test("pesan gagal unggah membawa detail aman dan tetap punya fallback", () => {
  assert.equal(
    pesanGagalUnggah("new row violates check constraint\n42P10"),
    "Gagal mengunggah bukti transfer: new row violates check constraint 42P10",
  );
  assert.equal(pesanGagalUnggah(null), "Gagal mengunggah bukti transfer.");
});
