import assert from "node:assert/strict";
import test from "node:test";

import { tentukanStatusVersiBom } from "./status-bom.ts";

const HARI_INI = "2026-12-12";
const MK_KARI_01 = "produk-mk-kari-01";
const MK_KARI_03 = "produk-mk-kari-03";

test("versi terjadwal masa depan tidak menghilangkan versi BERLAKU (v65 vs v88)", () => {
  // Regression for orca-6ub: seed 0015 punya MK-KARI-01 v65 efektif
  // 2026-11-07 dan v88 efektif 2026-12-18. Per 12 Des 2026 v65 harus tetap
  // BERLAKU; v88 baru TERJADWAL dan tidak boleh men-DIGANTIKAN v65.
  const status = tentukanStatusVersiBom([
    { id: "v65", produk_id: MK_KARI_01, versi: 65, berlaku_dari: "2026-11-07" },
    { id: "v88", produk_id: MK_KARI_01, versi: 88, berlaku_dari: "2026-12-18" },
  ], HARI_INI);

  assert.equal(status.get("v65"), "BERLAKU");
  assert.equal(status.get("v88"), "TERJADWAL");
});

test("versi lama yang sudah digantikan tetap DIGANTIKAN", () => {
  const status = tentukanStatusVersiBom([
    { id: "v40", produk_id: MK_KARI_01, versi: 40, berlaku_dari: "2026-06-01" },
    { id: "v65", produk_id: MK_KARI_01, versi: 65, berlaku_dari: "2026-11-07" },
    { id: "v88", produk_id: MK_KARI_01, versi: 88, berlaku_dari: "2026-12-18" },
  ], HARI_INI);

  assert.equal(status.get("v40"), "DIGANTIKAN");
  assert.equal(status.get("v65"), "BERLAKU");
  assert.equal(status.get("v88"), "TERJADWAL");
});

test("versi yang berlaku hari ini langsung BERLAKU tanpa menunggu besok", () => {
  const status = tentukanStatusVersiBom([
    { id: "v76", produk_id: MK_KARI_03, versi: 76, berlaku_dari: HARI_INI },
  ], HARI_INI);

  assert.equal(status.get("v76"), "BERLAKU");
});

test("status dihitung per produk, bukan dari versi terbaru produk lain", () => {
  const status = tentukanStatusVersiBom([
    { id: "mk01-v65", produk_id: MK_KARI_01, versi: 65, berlaku_dari: "2026-11-07" },
    { id: "mk03-v76", produk_id: MK_KARI_03, versi: 76, berlaku_dari: "2026-12-12" },
    { id: "mk03-v77", produk_id: MK_KARI_03, versi: 77, berlaku_dari: "2027-01-05" },
  ], HARI_INI);

  assert.equal(status.get("mk01-v65"), "BERLAKU");
  assert.equal(status.get("mk03-v76"), "BERLAKU");
  assert.equal(status.get("mk03-v77"), "TERJADWAL");
});

test("tanggal sama diputuskan oleh nomor versi lebih tinggi secara deterministik", () => {
  // Schema melarang berlaku_dari ganda per produk, tetapi tie-breaker ini
  // menjaga hasil tetap satu pemenang bila data impor melanggar asumsi itu.
  const status = tentukanStatusVersiBom([
    { id: "v10", produk_id: MK_KARI_01, versi: 10, berlaku_dari: "2026-12-01" },
    { id: "v11", produk_id: MK_KARI_01, versi: 11, berlaku_dari: "2026-12-01" },
  ], HARI_INI);

  assert.equal(status.get("v11"), "BERLAKU");
  assert.equal(status.get("v10"), "DIGANTIKAN");
});

test("versi berikutnya menggantikan versi aktif setelah tanggalnya tiba", () => {
  const daftar = [
    { id: "v65", produk_id: MK_KARI_01, versi: 65, berlaku_dari: "2026-11-07" },
    { id: "v88", produk_id: MK_KARI_01, versi: 88, berlaku_dari: "2026-12-18" },
  ];

  const sebelum = tentukanStatusVersiBom(daftar, "2026-12-17");
  assert.equal(sebelum.get("v65"), "BERLAKU");
  assert.equal(sebelum.get("v88"), "TERJADWAL");

  const sesudah = tentukanStatusVersiBom(daftar, "2026-12-18");
  assert.equal(sesudah.get("v65"), "DIGANTIKAN");
  assert.equal(sesudah.get("v88"), "BERLAKU");
});
