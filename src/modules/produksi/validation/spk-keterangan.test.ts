import assert from "node:assert/strict";
import test from "node:test";

import { buatSpkSchema } from "../../../core/produksi/types.ts";
import { parseSpkCreateForm } from "./spk.ts";

const PRODUK = "11111111-1111-4111-8111-111111111111";
const BOM = "22222222-2222-4222-8222-222222222222";
const GUDANG = "33333333-3333-4333-8333-333333333333";

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const nilai = {
    produk_id: PRODUK,
    bom_versi_id: BOM,
    gudang_id: GUDANG,
    tanggal_perintah: "2026-11-01",
    tgl_target_selesai: "2026-11-05",
    target_qty: "12.5000",
    ...overrides,
  };
  for (const [kunci, isi] of Object.entries(nilai)) data.set(kunci, isi);
  return data;
}

test("form tanpa keterangan lolos schema core setelah gudang sumber ditentukan sistem", () => {
  // Regression for orca-zhc: the form never fills keterangan, so the module
  // schema normalizes it to null. The core schema must accept that null
  // instead of failing with the raw English Zod message.
  const hasil = parseSpkCreateForm(form());
  assert.ok(hasil.input);
  assert.equal(hasil.input.keterangan, null);

  const core = buatSpkSchema.safeParse({
    ...hasil.input,
    gudangId: GUDANG,
    kunci: undefined,
  });
  assert.equal(core.success, true);
  if (core.success) assert.equal(core.data.keterangan, undefined);
});

test("keterangan yang bukan teks ditolak dengan pesan Bahasa Indonesia", () => {
  const hasil = parseSpkCreateForm(form());
  assert.ok(hasil.input);
  const core = buatSpkSchema.safeParse({
    ...hasil.input,
    gudangId: GUDANG,
    keterangan: 123,
  });
  assert.equal(core.success, false);
  if (!core.success) {
    assert.equal(core.error.issues[0]?.path[0], "keterangan");
    assert.equal(core.error.issues[0]?.message, "Teks tidak valid.");
  }
});
