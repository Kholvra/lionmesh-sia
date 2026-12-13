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

test("keberhasilan Keluarkan bahan memuat ulang detail SPK", () => {
  const mulai = SUMBER.indexOf("const kirimIssue");
  const selesai = SUMBER.indexOf("useEffect(", mulai);
  const blok = SUMBER.slice(mulai, selesai);

  assert.ok(mulai >= 0 && selesai > mulai, "handler kirimIssue harus ada");
  assert.match(blok, /keluarkanBahanUntukSpk\(formData\)/);
  assert.match(blok, /muatSpkDetail\(currentSpk\.nomorSpk\)/);
  assert.match(blok, /setData\(muatUlang\.data\)/);
  assert.match(blok, /gagal dimuat ulang/);
});
