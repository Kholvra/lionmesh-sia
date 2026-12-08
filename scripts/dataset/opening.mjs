import { ACTOR, DATASET_VERSION, ID, OPENING_DATE } from "./config.mjs";
import { insertRows, jakarta, money, uuid } from "./lib.mjs";

const OPENING_TS = `${OPENING_DATE}T10:00:00Z`;

const BAHAN_QTY = {
  "WR-65": 12_000,
  "WR-80": 8_000,
  "WR-100": 5_000,
  "ZN-01": 1_200,
  "FL-01": 800,
  "PK-01": 1_500,
};

function openingQty(product, index) {
  if (product.tipe === "bahan") return BAHAN_QTY[product.kode] ?? 500;
  if (product.tipe === "barang_dalam_proses") return 90 + index * 10;
  return 220 + ((index * 17) % 180);
}

export async function seedOpening(client, { products }) {
  const accounts = new Map(
    (await client.query("select id, peran from public.akun")).rows.map((row) => [row.peran, row.id]),
  );

  const mutasi = [];
  const saldo = [];
  let nilaiBahan = 0;
  let nilaiWip = 0;
  let nilaiJadi = 0;

  products.forEach((product, index) => {
    const qty = openingQty(product, index);
    const nilai = money(qty * product.hargaPokok);
    const gudangId = product.tipe === "bahan" ? ID.gudang.bahan : ID.gudang.utama;
    if (product.tipe === "bahan") nilaiBahan += nilai;
    else if (product.tipe === "barang_dalam_proses") nilaiWip += nilai;
    else nilaiJadi += nilai;

    mutasi.push({
      id: uuid(`mutasi:saldo-awal:${product.kode}`),
      produk_id: product.id,
      gudang_id: gudangId,
      tanggal: OPENING_TS,
      tipe: "MASUK",
      qty,
      harga_satuan: product.hargaPokok,
      nilai,
      sumber_tipe: "SALDO_AWAL",
      sumber_id: ID.saldoAwal,
      alasan: null,
      created_by: ACTOR.accounting,
      created_at: OPENING_TS,
      updated_at: OPENING_TS,
    });
    saldo.push({
      produk_id: product.id,
      gudang_id: gudangId,
      qty,
      nilai,
      harga_rata: product.hargaPokok,
      created_by: ACTOR.accounting,
      created_at: OPENING_TS,
      updated_at: OPENING_TS,
    });
  });

  await insertRows(client, "mutasi_stok", mutasi);
  await insertRows(client, "saldo_stok", saldo);

  const kas = 1_450_000_000;
  const piutang = 1_120_000_000;
  const utang = 825_000_000;
  const debit = kas + piutang + nilaiBahan + nilaiWip + nilaiJadi;
  const ekuitas = debit - utang;

  const lines = [
    ["kas_bank", kas, 0],
    ["piutang_usaha", piutang, 0],
    ["persediaan_bahan", nilaiBahan, 0],
    ["barang_dalam_proses", nilaiWip, 0],
    ["persediaan_barang_jadi", nilaiJadi, 0],
    ["utang_usaha", 0, utang],
    ["laba_ditahan", 0, ekuitas],
  ];

  const journalId = uuid("jurnal:saldo-awal:2026-05");
  await insertRows(client, "jurnal", [{
    id: journalId,
    tanggal: OPENING_TS,
    sumber_tipe: "SALDO_AWAL",
    sumber_id: ID.saldoAwal,
    sumber_nomor: "SALDO-AWAL/2026/05",
    sumber_pemicu: "SALDO_AWAL",
    mata_uang: "IDR",
    jurnal_asal_id: null,
    created_by: ACTOR.accounting,
    created_at: OPENING_TS,
    updated_at: OPENING_TS,
  }]);

  await insertRows(client, "detail_jurnal", lines.map(([peran, d, k], index) => ({
    id: uuid(`detail:saldo-awal:${index}`),
    jurnal_id: journalId,
    akun_id: accounts.get(peran),
    debit: d,
    kredit: k,
    created_by: ACTOR.accounting,
    created_at: OPENING_TS,
    updated_at: OPENING_TS,
  })));

  const periods = [
    [2026, 5, "kunci"],
    [2026, 6, "buka"],
    [2026, 7, "buka"],
    [2026, 8, "buka"],
    [2026, 9, "buka"],
    [2026, 10, "buka"],
    [2026, 11, "buka"],
    [2026, 12, "buka"],
  ];
  await insertRows(client, "periode_akuntansi", periods.map(([tahun, bulan, status]) => ({
    tahun,
    bulan,
    status,
    created_by: ACTOR.accounting,
    created_at: `${tahun}-${String(bulan).padStart(2, "0")}-01T00:00:00Z`,
    updated_at: `${tahun}-${String(bulan).padStart(2, "0")}-01T00:00:00Z`,
  })));

  await client.query(
    `insert into public.tahun_buku (id, tahun, status, created_by, created_at, updated_at)
     values ($1, 2026, 'terbuka', $2, $3, $3)
     on conflict (tahun) do nothing`,
    [uuid("tahun-buku:2026"), ACTOR.accounting, jakarta("2026-01-01", 0)],
  );

  await insertRows(client, "_seed_meta", [{ version: DATASET_VERSION }]);

  return { nilaiBahan, nilaiWip, nilaiJadi, debit, ekuitas };
}
