import assert from "node:assert/strict";
import test from "node:test";

import { sumberNomorPembayaran } from "./sumber.ts";

test("referensi transfer dipakai bila teller mengisinya", () => {
  assert.equal(
    sumberNomorPembayaran("TRF-2026-12-001", "PERIODE_GAJI/2026/12/0001"),
    "TRF-2026-12-001",
  );
});

test("referensi kosong jatuh ke nomor dokumen periode, bukan UUID batch", () => {
  assert.equal(
    sumberNomorPembayaran(null, "PERIODE_GAJI/2026/12/0001"),
    "PERIODE_GAJI/2026/12/0001",
  );
  assert.equal(
    sumberNomorPembayaran("   ", "PERIODE_GAJI/2026/12/0001"),
    "PERIODE_GAJI/2026/12/0001",
  );
});
