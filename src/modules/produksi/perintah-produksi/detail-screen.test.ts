import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const SUMBER = readFileSync(new URL("./detail-screen.tsx", import.meta.url), "utf8");

test("detail SPK tidak lagi menampilkan tombol status manual", () => {
  assert.doesNotMatch(SUMBER, /Mulai produksi/);
  assert.doesNotMatch(SUMBER, /Tandai bahan siap/);
});

test("jalur Keluarkan bahan tetap tersedia", () => {
  assert.match(SUMBER, /Keluarkan bahan/);
});
