import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { muatTs } from "../../../../scripts/lib/ts-loader.mjs";

type MuatTs = (
  path: string,
  resolve: (specifier: string) => unknown,
  baseUrl: string,
) => unknown;

const loadTs = muatTs as unknown as MuatTs;
const BASE = new URL("./", import.meta.url).href;
const RETUR_ID = "11111111-1111-4111-8111-111111111111";
const ITEM_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

type DbCall = {
  table: string;
  op: "select" | "insert" | "update";
  values: unknown;
  filters: Array<[string, unknown]>;
};

type JournalInput = {
  sumberPemicu: string;
  baris: Array<{ akunPeran: string; debit: string; kredit: string }>;
};

type MutasiInput = {
  qty: string;
  hargaSatuan: string;
  sumberTipe: string;
};

type QcResult = {
  ok: boolean;
  message?: string;
  data?: { status: string; message: string };
};

type LoadedAction = {
  catatQcReturAction: (input: {
    returId: string;
    catatan: string | null;
    items: Array<{ itemId: string; qtyLulus: number }>;
  }) => Promise<QcResult>;
};

type FakeDb = {
  from: (table: string) => unknown;
  calls: DbCall[];
};

function fakeDb(retur: Record<string, unknown>, items: Record<string, unknown>[]): FakeDb {
  const calls: DbCall[] = [];

  function response(call: DbCall): { data: unknown; error: null } {
    if (call.table === "retur_penjualan" && call.op === "select") {
      return { data: retur, error: null };
    }
    if (call.table === "retur_penjualan_item" && call.op === "select") {
      return { data: items, error: null };
    }
    return { data: null, error: null };
  }

  function builder(table: string) {
    const state: DbCall = { table, op: "select", values: null, filters: [] };
    const b = {
      select: () => b,
      insert: (values: unknown) => {
        state.op = "insert";
        state.values = values;
        return b;
      },
      update: (values: unknown) => {
        state.op = "update";
        state.values = values;
        return b;
      },
      eq: (key: string, value: unknown) => {
        state.filters.push([key, value]);
        return b;
      },
      maybeSingle: () => b,
      single: () => b,
      then: (resolve: (value: unknown) => void) => {
        calls.push({ ...state, filters: [...state.filters] });
        resolve(response(state));
      },
    };
    return b;
  }

  return { from: builder, calls };
}

function loadAction(saldo: Record<string, number>) {
  const effects = {
    catatMutasi: [] as MutasiInput[],
    postJournal: [] as JournalInput[],
    pindahStatus: [] as Array<{ statusTujuan: string }>,
  };
  const calc = loadTs("./calc.ts", () => {
    throw new Error("calc has no dependencies");
  }, BASE);
  const constants = loadTs("./constants.ts", () => {
    throw new Error("constants has no dependencies");
  }, BASE);
  const db = fakeDb(
    {
      id: RETUR_ID,
      dokumen_id: "22222222-2222-4222-8222-222222222222",
      nomor: "RJ-TEST",
      faktur_id: "33333333-3333-4333-8333-333333333333",
      tanggal: "2025-09-15",
      status: "DISETUJUI",
      faktur: {
        dokumen_id: "44444444-4444-4444-8444-444444444444",
        tarif_ppn: "0.11",
        sisa_piutang: "1000000",
        total: "1000000",
        status: "DITERBITKAN",
      },
    },
    [
      {
        id: ITEM_ID,
        produk_id: "p1",
        gudang_id: "g1",
        qty_retur: "5",
        harga_satuan: "100000",
        diskon_persen: "0",
      },
    ],
  );

  const action = loadTs("./actions.ts", (specifier: string) => {
    if (specifier === "next/cache") return { revalidatePath: () => {} };
    if (specifier === "@/core/dokumen") {
      return {
        buatDokumen: async () => ({
          ok: true,
          data: { dokumen: { id: "dok", nomor: "RJ-TEST" } },
        }),
        getDokumen: async () => ({ ok: true, data: { versi: 1 } }),
        pindahStatusDokumen: async (_db: unknown, input: { statusTujuan: string }) => {
          effects.pindahStatus.push(input);
          return { ok: true };
        },
      };
    }
    if (specifier === "@/core/inventory") {
      return {
        getSaldoStok: async (_db: unknown, produkId: string, gudangId: string) => ({
          ok: true,
          data: { harga_rata: String(saldo[`${produkId}/${gudangId}`] ?? 0) },
        }),
        catatMutasi: async (_db: unknown, input: MutasiInput) => {
          effects.catatMutasi.push(input);
          return { ok: true, data: {} };
        },
      };
    }
    if (specifier === "@/core/ledger") {
      return {
        postJournal: async (_db: unknown, input: JournalInput) => {
          effects.postJournal.push(input);
          return { ok: true, data: { jurnalId: `jurnal-${effects.postJournal.length}` } };
        },
      };
    }
    if (specifier === "@/lib/auth/permissions") return { cekIzin: () => true };
    if (specifier === "@/lib/auth/server") {
      const sesi = { profile: { id: "user-qc", peran: "qc" } };
      return { requireIzin: async () => sesi, requireSesi: async () => sesi };
    }
    if (specifier === "@/lib/result") {
      return {
        ok: (data: unknown) => ({ ok: true, data }),
        fail: (message: string) => ({ ok: false, message }),
      };
    }
    if (specifier === "@/lib/supabase/admin") {
      return { createAdminClient: () => db };
    }
    if (specifier === "./calc") return calc;
    if (specifier === "./constants") return constants;
    if (specifier === "./schema") {
      return {
        qcReturSchema: { safeParse: (value: unknown) => ({ success: true, data: value }) },
        createReturSchema: { safeParse: (value: unknown) => ({ success: true, data: value }) },
        isValidUuid: () => true,
      };
    }
    throw new Error(`Unexpected dependency: ${specifier}`);
  }, BASE) as LoadedAction;

  return { action, db, effects };
}

const qcInput = {
  returId: RETUR_ID,
  catatan: null,
  items: [{ itemId: ITEM_ID, qtyLulus: 5 }],
};

function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function totalSisi(baris: JournalInput["baris"], sisi: "debit" | "kredit") {
  return baris.reduce((total, row) => total + Number(row[sisi]), 0);
}

describe("catatQcReturAction — average cost precondition", () => {
  it("rejects a zero average cost without any stock mutation, journal, or write", async () => {
    const { action, db, effects } = loadAction({ "p1/g1": 0 });

    const res = await action.catatQcReturAction(qcInput);

    assert.deepEqual(res, {
      ok: false,
      message:
        "Harga rata-rata produk belum tersedia. Retur tidak dapat diproses.",
    });
    assert.equal(effects.catatMutasi.length, 0);
    assert.equal(effects.postJournal.length, 0);
    assert.equal(effects.pindahStatus.length, 0);
    assert.deepEqual(
      db.calls.filter((call) => call.op !== "select"),
      [],
      "a rejected QC attempt must not write any row",
    );
  });

  it("posts a normal return at qty lulus x harga rata with balanced journals", async () => {
    const { action, db, effects } = loadAction({ "p1/g1": 1200 });

    const res = await action.catatQcReturAction(qcInput);

    assert.equal(res.ok, true);
    assert.equal(res.data?.status, "SELESAI");

    assert.equal(effects.catatMutasi.length, 1);
    assert.equal(effects.catatMutasi[0].sumberTipe, "RETUR");
    assert.equal(effects.catatMutasi[0].qty, "5");
    assert.equal(effects.catatMutasi[0].hargaSatuan, "1200.0000");

    assert.equal(effects.postJournal.length, 2);
    const kreditMemo = effects.postJournal.find(
      (journal) => journal.sumberPemicu === "KREDIT_MEMO_RETUR",
    );
    const pembalikHpp = effects.postJournal.find(
      (journal) => journal.sumberPemicu === "PEMBALIK_HPP_RETUR",
    );
    assert.ok(kreditMemo);
    assert.ok(pembalikHpp);
    assert.deepEqual(plain(kreditMemo.baris), [
      { akunPeran: "penjualan", debit: "500000.00", kredit: "0.00" },
      { akunPeran: "ppn_keluaran", debit: "55000.00", kredit: "0.00" },
      { akunPeran: "piutang_usaha", debit: "0.00", kredit: "555000.00" },
    ]);
    assert.deepEqual(plain(pembalikHpp.baris), [
      { akunPeran: "persediaan_barang_jadi", debit: "6000.00", kredit: "0.00" },
      { akunPeran: "hpp", debit: "0.00", kredit: "6000.00" },
    ]);
    for (const journal of effects.postJournal) {
      assert.equal(
        totalSisi(journal.baris, "debit"),
        totalSisi(journal.baris, "kredit"),
      );
    }

    assert.equal(effects.pindahStatus.length, 1);
    assert.equal(effects.pindahStatus[0].statusTujuan, "SELESAI");

    const writes = db.calls.filter((call) => call.op === "update");
    assert.ok(writes.some((call) => call.table === "retur_penjualan_item"));
    assert.ok(writes.some((call) => call.table === "faktur"));
    assert.ok(writes.some((call) => call.table === "retur_penjualan"));
  });
});
