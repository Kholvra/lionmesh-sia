import assert from "node:assert/strict";
import test from "node:test";

import { parseDate } from "@internationalized/date";

import { transitionDatePicker } from "./date-utils.ts";

const TANGGAL_10 = parseDate("2026-12-10");
const TANGGAL_17 = parseDate("2026-12-17");

test("menutup popover tanpa memilih tidak memicu onChange", () => {
  const hasil = transitionDatePicker(
    "dismiss",
    { draft: TANGGAL_17, committed: TANGGAL_17 },
    null,
  );
  assert.equal(hasil.emit, undefined);
  assert.equal(hasil.draft?.toString(), "2026-12-17");
  assert.equal(hasil.committed?.toString(), "2026-12-17");
});

test("menutup popover setelah memilih mengirim tanggal yang terlihat di tombol", () => {
  const hasil = transitionDatePicker(
    "dismiss",
    { draft: TANGGAL_17, committed: TANGGAL_10 },
    null,
  );
  assert.equal(hasil.emit?.toString(), "2026-12-17");
  assert.equal(hasil.draft?.toString(), "2026-12-17");
  assert.equal(hasil.committed?.toString(), "2026-12-17");
});

test("Terapkan menjadikan draft sebagai nilai terkirim", () => {
  const hasil = transitionDatePicker(
    "apply",
    { draft: TANGGAL_17, committed: TANGGAL_10 },
    null,
  );
  assert.equal(hasil.emit?.toString(), "2026-12-17");
  assert.equal(hasil.committed?.toString(), "2026-12-17");
});

test("Batal mengembalikan tombol dan nilai terkirim ke tanggal saat dibuka", () => {
  const hasil = transitionDatePicker(
    "cancel",
    { draft: TANGGAL_17, committed: TANGGAL_10 },
    null,
  );
  assert.equal(hasil.emit?.toString(), "2026-12-10");
  assert.equal(hasil.draft?.toString(), "2026-12-10");
  assert.equal(hasil.committed?.toString(), "2026-12-10");
});

test("membuka popover memakai nilai terkontrol, bukan draft lama", () => {
  const hasil = transitionDatePicker(
    "open",
    { draft: TANGGAL_17, committed: TANGGAL_10 },
    TANGGAL_10,
  );
  assert.equal(hasil.emit, undefined);
  assert.equal(hasil.draft?.toString(), "2026-12-10");
  assert.equal(hasil.committed?.toString(), "2026-12-10");
});

test("membuka popover tanpa nilai terkontrol mempertahankan draft", () => {
  const hasil = transitionDatePicker(
    "open",
    { draft: TANGGAL_17, committed: TANGGAL_10 },
    null,
  );
  assert.equal(hasil.emit, undefined);
  assert.equal(hasil.draft?.toString(), "2026-12-17");
  assert.equal(hasil.committed?.toString(), "2026-12-17");
});
