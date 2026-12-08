// Dataset operasional — configuration and deterministic helpers.
// Anchor is the last complete day: the data is a snapshot of end-of-day 7 Dec 2026.

export const DB_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export const AS_OF = "2026-12-07";
export const OPENING_DATE = "2026-05-31";
export const DATASET_VERSION = "0016";
export const RNG_SEED = 20260601;
export const NAMESPACE = "8f0c1f9a-4a2b-5c3d-9e4f-1a2b3c4d5e6f";

export const ACTOR = {
  penjualan: "f0080000-0000-4000-8100-000000000001",
  pengiriman: "f0080000-0000-4000-8100-000000000002",
  gudang: "f0080000-0000-4000-8100-000000000003",
  purchasing: "f0080000-0000-4000-8100-000000000004",
  qc: "f0080000-0000-4000-8100-000000000005",
  produksi: "f0080000-0000-4000-8100-000000000006",
  accounting: "f0080000-0000-4000-8100-000000000007",
  finance: "f0080000-0000-4000-8100-000000000008",
  manajemen: "f0080000-0000-4000-8100-000000000009",
  direksi: "f0080000-0000-4000-8100-000000000010",
  hr: "f0080000-0000-4000-8100-000000000011",
  supervisor: "f0080000-0000-4000-8100-000000000012",
  karyawan: "f0080000-0000-4000-8100-000000000013",
};

export const ID = {
  satuan: {
    pcs: "d0000000-0000-4000-8000-000000000001",
    lembar: "d0000000-0000-4000-8000-000000000002",
    kg: "d0000000-0000-4000-8000-000000000003",
    rol: "d0000000-0000-4000-8000-000000000004",
    batang: "d0000000-0000-4000-8000-000000000005",
  },
  gudang: {
    utama: "d0000000-0000-4000-8100-000000000001",
    bahan: "d0000000-0000-4000-8100-000000000002",
  },
  kategori: {
    bahan: "d0000000-0000-4000-8200-000000000001",
    wip: "d0000000-0000-4000-8200-000000000002",
    jadi: "d0000000-0000-4000-8200-000000000003",
  },
  rekening: {
    bca: "d0000000-0000-4000-8300-000000000001",
    mandiri: "d0000000-0000-4000-8300-000000000002",
  },
  saldoAwal: "d0000000-0000-4000-8400-000000000001",
};

export const PERIODE = [
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
  "2026-12",
];
