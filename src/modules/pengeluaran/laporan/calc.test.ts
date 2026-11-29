import assert from "node:assert/strict";
import test from "node:test";

import {
  hitungUmurDanBucket,
  jumlahQty,
  rentangBulanBerjalan,
  ringkasInvoiceRef,
  statusesLaporan,
  validasiPerTanggal,
  validasiRentang,
  validasiStatus,
} from "./calc.ts";

test("rentang default mengikuti bulan berjalan", () => {
  assert.deepEqual(rentangBulanBerjalan("2026-11-29"), {
    dari: "2026-11-01",
    sampai: "2026-11-30",
  });
});

test("validasi rentang bebas: urutan terbalik dan format salah", () => {
  assert.equal(
    validasiRentang("2026-11-20", "2026-11-10"),
    "Tanggal mulai tidak boleh melebihi tanggal akhir.",
  );
  assert.match(validasiRentang("20-11-2026", "2026-11-30") ?? "", /YYYY-MM-DD/);
  assert.equal(validasiRentang("", ""), null);
  assert.equal(validasiRentang("2026-11-01", "2026-11-30"), null);
});

test("validasi Per tanggal dan Status (Q-04, Q-09)", () => {
  assert.equal(validasiPerTanggal("", "2026-11-29"), "Pilih tanggal laporan.");
  assert.equal(validasiPerTanggal("2026-11-31", "2026-11-29"), "Pilih tanggal laporan.");
  assert.equal(
    validasiPerTanggal("2026-11-30", "2026-11-29"),
    "Tanggal laporan tidak boleh melebihi hari ini.",
  );
  assert.equal(validasiPerTanggal("2026-11-29", "2026-11-29"), null);
  assert.equal(validasiStatus(""), null);
  assert.match(validasiStatus("DIBATALKAN") ?? "", /TERCATAT, DIBAYAR_SEBAGIAN, LUNAS/);
  assert.deepEqual(statusesLaporan(undefined), [
    "TERCATAT",
    "DIBAYAR_SEBAGIAN",
  ]);
  assert.deepEqual(statusesLaporan("LUNAS"), [
    "TERCATAT",
    "DIBAYAR_SEBAGIAN",
    "LUNAS",
  ]);
  assert.deepEqual(statusesLaporan("DIBATALKAN"), [
    "TERCATAT",
    "DIBAYAR_SEBAGIAN",
  ]);
});

test("umur dan bucket mengikuti PD-009", () => {
  const kasus: readonly [string, number, string][] = [
    ["2026-11-29", 0, "Belum Jatuh Tempo"],
    ["2026-11-19", 10, "1–30 Hari"],
    ["2026-10-15", 45, "31–60 Hari"],
    ["2026-08-31", 90, "61–90 Hari"],
    ["2026-07-31", 121, "> 90 Hari"],
  ];
  for (const [jatuhTempo, umur, label] of kasus) {
    const hasil = hitungUmurDanBucket(jatuhTempo, "2026-11-29");
    assert.equal(hasil.umurHari, umur);
    assert.equal(hasil.bucket.label, label);
  }
});

test("invoice ref digabung koma dan dipotong dengan jumlah", () => {
  assert.equal(
    ringkasInvoiceRef(["INV-X", "INV-Y", "INV-Z"]),
    "INV-X, INV-Y, INV-Z",
  );
  const panjang = ringkasInvoiceRef([
    "INV-00000000000000000000000000000001",
    "INV-00000000000000000000000000000002",
    "INV-00000000000000000000000000000003",
  ]);
  assert.match(panjang, /\(\+1\)/);
  assert.equal(ringkasInvoiceRef([]), "—");
});

test("qty dijumlah presisi tanpa floating point", () => {
  assert.equal(jumlahQty(["2.5", "1.25", "0.0001"]), "3.7501");
  assert.equal(jumlahQty(["12"]), "12");
});
