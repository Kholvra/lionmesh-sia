import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hitungKreditMemoBaris,
  hitungNilaiMasukStok,
  hitungSisaBolehRetur,
  rencanaNilaiMasukStokQc,
  round2,
} from "./calc.ts";

describe("PD-007 calc — Kredit Memo, Nilai Stok Masuk & Sisa Retur", () => {
  it("rounds monetary values to 2 decimals", () => {
    assert.equal(round2(1234.565), 1234.57);
    assert.equal(round2(1234.564), 1234.56);
  });

  it("computes credit memo DPP, PPN (T=0.11), and total with line discount (AC-05)", () => {
    const res = hitungKreditMemoBaris({
      qtyLulus: 5,
      hargaSatuan: 100000,
      diskonPersen: 10,
      tarifPpn: 0.11,
    });
    assert.equal(res.dpp, 450000);
    assert.equal(res.ppn, 49500);
    assert.equal(res.total, 499500);
  });

  it("computes stock-in valuation at current harga_rata (AC-10)", () => {
    assert.equal(hitungNilaiMasukStok(200, 5000), 1000000);
    assert.equal(hitungNilaiMasukStok(0, 5000), 0);
  });

  it("computes remaining returnable qty per invoice line (AC-11)", () => {
    assert.equal(hitungSisaBolehRetur(200, 150), 50);
    assert.equal(hitungSisaBolehRetur(200, 220), 0);
  });
});

describe("PD-007 QC stock plan — average cost precondition", () => {
  it("rejects the whole plan when any passed item has zero average cost", () => {
    // The action validates this plan before catatMutasi/postJournal, so a
    // rejection leaves no stock mutation, journal, or partial status behind.
    const res = rencanaNilaiMasukStokQc([
      { itemId: "baris-1", qtyLulus: 5, hargaRata: 1200 },
      { itemId: "baris-2", qtyLulus: 2, hargaRata: 0 },
    ]);

    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(
      res.message,
      "Harga rata-rata produk belum tersedia. Retur tidak dapat diproses.",
    );
  });

  it("ignores items with zero passed qty when checking average cost", () => {
    const res = rencanaNilaiMasukStokQc([
      { itemId: "baris-1", qtyLulus: 0, hargaRata: 0 },
      { itemId: "baris-2", qtyLulus: 3, hargaRata: 1200 },
    ]);

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.nilaiPerItem.get("baris-1"), 0);
    assert.equal(res.nilaiPerItem.get("baris-2"), 3600);
  });

  it("values a normal return at qty lulus x harga rata and keeps the credit memo on invoice price", () => {
    const res = rencanaNilaiMasukStokQc([
      { itemId: "baris-1", qtyLulus: 5, hargaRata: 1200 },
      { itemId: "baris-2", qtyLulus: 1.5, hargaRata: 800 },
    ]);

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual([...res.nilaiPerItem], [
      ["baris-1", 6000],
      ["baris-2", 1200],
    ]);
    assert.equal(res.totalNilaiMasukStok, 7200);

    const km = hitungKreditMemoBaris({
      qtyLulus: 5,
      hargaSatuan: 100000,
      diskonPersen: 0,
      tarifPpn: 0.11,
    });
    assert.deepEqual(km, { dpp: 500000, ppn: 55000, total: 555000 });
  });
});
