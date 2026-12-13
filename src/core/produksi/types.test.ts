import assert from "node:assert/strict";
import test from "node:test";

import {
  ajukanPermintaanBahanSchema,
  buatSpkSchema,
  catatHasilSchema,
  catatKjkSchema,
  catatOverheadAktualSchema,
  catatQcSchema,
  keluarkanBahanSchema,
  terimaBarangJadiSchema,
  tetapkanTarifOverheadSchema,
} from "./types.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const ID_2 = "22222222-2222-4222-8222-222222222222";
const ID_3 = "33333333-3333-4333-8333-333333333333";
const WAKTU = "2026-12-12T08:00:00Z";

const kasus = [
  ["buatSpk", buatSpkSchema, {
    produkId: ID, bomVersiId: ID_2, gudangId: ID_3,
    tanggalPerintah: "2026-12-12", tglTargetSelesai: "2026-12-15",
    targetQty: "10", keterangan: null,
  }],
  ["ajukanPermintaanBahan", ajukanPermintaanBahanSchema, {
    woId: ID, gudangId: ID_2, tanggalButuh: "2026-12-15",
    baris: [{ produkId: ID_3, satuanId: ID_3, qty: "1" }], keterangan: null,
  }],
  ["keluarkanBahan", keluarkanBahanSchema, {
    woId: ID, produkId: ID_2, satuanId: ID_3, gudangId: ID_3,
    qty: "1", tanggal: WAKTU, keterangan: null,
  }],
  ["catatHasil", catatHasilSchema, {
    woId: ID, percobaan: 1, qtyDiproses: "1", keterangan: null,
  }],
  ["catatQc", catatQcSchema, {
    hasilId: ID, woId: ID_2, qtyLulus: "1", qtyRework: "0",
    qtyReject: "0", catatan: null,
  }],
  ["terimaBarangJadi", terimaBarangJadiSchema, {
    woId: ID, gudangId: ID_2, qty: "1", tanggal: WAKTU,
    kunciQc: "kunci", keterangan: null,
  }],
  ["catatKjk", catatKjkSchema, {
    woId: ID, karyawanId: ID_2, tanggal: "2026-12-12", jamKerja: "1",
    tarifPerJam: "0", keterangan: null,
  }],
  ["tetapkanTarifOverhead", tetapkanTarifOverheadSchema, {
    berlakuDari: "2026-12-12", tarif: "0", kapasitasNormal: "1", keterangan: null,
  }],
  ["catatOverheadAktual", catatOverheadAktualSchema, {
    periode: "2026-12-01", akunId: ID, nilai: "100", keterangan: null,
  }],
] as const;

for (const [nama, schema, input] of kasus) {
  test(`${nama} menerima keterangan null dari pemanggil teksOpsionalSchema`, () => {
    const hasil = schema.safeParse(input);
    assert.equal(hasil.success, true, nama);
    if (hasil.success) {
      const data = hasil.data as Record<string, unknown>;
      assert.equal(data.keterangan ?? data.catatan, undefined);
    }
  });
}

import { kunciIdempotensi } from "./types.ts";

test("kunci QC tunggal memakai satu segmen kosong di akhir", () => {
  const kunci = kunciIdempotensi("CATAT_QC", ["hasil-1", "wo-1"]);
  assert.equal(kunci, "K10|CATAT_QC|hasil-1|wo-1|");
  assert.doesNotMatch(kunci, /K10\|CATAT_QC\|.*K10\|CATAT_QC\|/);
});
