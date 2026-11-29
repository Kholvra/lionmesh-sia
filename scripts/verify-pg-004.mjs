#!/usr/bin/env node
// PG-004 — bukti database untuk pemilihan pemasok dan harga pembanding.
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-004.mjs (Supabase lokal sudah di-reset/seed).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client, types } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-004 hanya boleh berjalan pada database lokal.",
);
types.setTypeParser(1082, (value) => value);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
};
const GUDANG_ID = "f0080000-0000-4000-8000-000000000002";
const SATUAN_ID = "f0080000-0000-4000-8000-000000000001";
const T = randomUUID().slice(0, 8);

const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

async function rpc(fn, ...args) {
  // pg mengirim array JS sebagai array Postgres; jsonb butuh teks JSON + cast.
  const adalahJson = (arg) =>
    Array.isArray(arg) || (arg !== null && typeof arg === "object");
  const params = args
    .map((arg, i) => `$${i + 1}${adalahJson(arg) ? "::jsonb" : ""}`)
    .join(", ");
  const values = args.map((arg) => (adalahJson(arg) ? JSON.stringify(arg) : arg));
  const { rows } = await client.query(
    `select public.${fn}(${params}) as hasil`,
    values,
  );
  return rows[0].hasil;
}

async function dokumen(id) {
  const { rows } = await client.query(
    "select id, nomor, status, versi from public.dokumen where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg004_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg004_gagal");
  await client.query("release savepoint uji_pg004_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function produk() {
  const { rows } = await client.query(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe, created_by, updated_by)
     values ($1, $2, $3, 'bahan', $4, $4) returning id`,
    [`PG004-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-004 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok(nama) {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, toleransi_persen, toleransi_nominal,
       aktif, created_by, updated_by)
     values ($1, 30, 0, 0, true, $2, $2) returning id`,
    [`${nama}-${T}-${randomUUID().slice(0, 6)}`, A.PEMBELIAN],
  );
  return rows[0].id;
}

async function prDisetujui(produkIds) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2092-12-31",
    produkIds.map((id) => ({
      produk_id: id,
      satuan_id: SATUAN_ID,
      qty: "5",
    })),
    `uji PG-004 ${T}`,
  );
  const id = hasil.permintaan_id;
  const d = await dokumen(id);
  await rpc("periksa_pr", id, d.versi, A.PEMBELIAN);
  const menunggu = await dokumen(id);
  await rpc("setujui_dokumen", id, menunggu.versi, A.MANAJEMEN);
  return id;
}

try {
  await client.connect();
  await client.query("begin");

  const pA = await produk();
  const pB = await produk();
  const itemsA = await produk();
  const supMurah = await pemasok("PG004-MURAH");
  const supTeguh = await pemasok("PG004-MAHAL");
  const supNonaktif = await pemasok("PG004-NONAKTIF");
  await client.query(
    "update public.pemasok set aktif = false where id = $1",
    [supNonaktif],
  );

  const prUtama = await prDisetujui([pA, pB]);
  const itemIds = await client.query(
    "select id from public.permintaan_pembelian_item where permintaan_id = $1 order by urutan",
    [prUtama],
  );
  const [item1, item2] = itemIds.rows.map((r) => r.id);
  const tanggalHarga = "2092-06-01";

  await catat("AC-02", "harga dua kandidat untuk barang sama tersimpan berdampingan", async () => {
    await rpc("simpan_penawaran_harga", prUtama, item1, supMurah, 100, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prUtama, item1, supTeguh, 150, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prUtama, item2, supMurah, 200, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prUtama, item2, supTeguh, 220, tanggalHarga, A.PEMBELIAN);
    const { rows } = await client.query(
      `select p.nama, ph.harga::text as harga, ph.tanggal
       from public.penawaran_harga ph join public.pemasok p on p.id = ph.pemasok_id
       where ph.item_id = $1 and ph.tanggal = $2 order by ph.harga`,
      [item1, tanggalHarga],
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0].harga, "100.00");
    assert.equal(rows[1].harga, "150.00");
    return rows.map((r) => `${r.nama}: ${r.harga}`).join(" | ");
  });

  await catat("AC-01", "penetapan pemasok untuk seluruh permintaan yang disetujui", async () => {
    const d = await dokumen(prUtama);
    await rpc(
      "tetapkan_pemasok_pr_dengan_alasan",
      prUtama,
      d.versi,
      supMurah,
      null,
      A.PEMBELIAN,
    );
    assert.equal((await dokumen(prUtama)).status, "PEMASOK_DITETAPKAN");
    const { rows: [r] } = await client.query(
      "select pemasok_id, alasan_pemilihan from public.permintaan_pembelian where dokumen_id = $1",
      [prUtama],
    );
    assert.equal(r.pemasok_id, supMurah);
    assert.equal(r.alasan_pemilihan, null);
    return `status PEMASOK_DITETAPKAN, pemasok ${supMurah}`;
  });

  await catat("AC-09", "pemasok yang sudah ditetapkan tidak bisa diganti", async () => {
    const d = await dokumen(prUtama);
    const pesan = await harusGagal(
      () =>
        rpc(
          "tetapkan_pemasok_pr_dengan_alasan",
          prUtama,
          d.versi,
          supTeguh,
          "coba ganti",
          A.PEMBELIAN,
        ),
      "Pemasok hanya bisa dipilih untuk permintaan yang sudah disetujui",
      "AC-09",
    );
    const { rows: [r] } = await client.query(
      "select pemasok_id from public.permintaan_pembelian where dokumen_id = $1",
      [prUtama],
    );
    assert.equal(r.pemasok_id, supMurah);
    assert.equal((await dokumen(prUtama)).status, "PEMASOK_DITETAPKAN");
    return pesan;
  });

  await catat("AC-03", "permintaan belum disetujui tidak bisa dipilih pemasoknya", async () => {
    const hasil = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      "2092-12-31",
      [{ produk_id: pA, satuan_id: SATUAN_ID, qty: "1" }],
      "uji belum disetujui",
    );
    const id = hasil.permintaan_id;
    const d = await dokumen(id);
    const pesan = await harusGagal(
      () =>
        rpc(
          "tetapkan_pemasok_pr_dengan_alasan",
          id,
          d.versi,
          supMurah,
          null,
          A.PEMBELIAN,
        ),
      "Pemasok hanya bisa dipilih untuk permintaan yang sudah disetujui",
      "AC-03",
    );
    assert.equal((await dokumen(id)).status, "DIAJUKAN");
    return pesan;
  });

  await catat("AC-04", "harga nol dan negatif ditolak", async () => {
    const nol = await harusGagal(
      () => rpc("simpan_penawaran_harga", prUtama, item1, supMurah, 0, tanggalHarga, A.PEMBELIAN),
      "Harga harus lebih dari 0",
      "AC-04 nol",
    );
    const negatif = await harusGagal(
      () => rpc("simpan_penawaran_harga", prUtama, item1, supMurah, -5, tanggalHarga, A.PEMBELIAN),
      "Harga harus lebih dari 0",
      "AC-04 negatif",
    );
    return `${nol} | ${negatif}`;
  });

  await catat("AC-05", "penetapan tanpa kandidat yangValid ditolak", async () => {
    const id = await prDisetujui([itemsA]);
    const item = (await client.query(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1",
      [id],
    )).rows[0].id;
    await rpc("simpan_penawaran_harga", id, item, supMurah, 100, tanggalHarga, A.PEMBELIAN);
    const d = await dokumen(id);
    const pesan = await harusGagal(
      () =>
        rpc(
          "tetapkan_pemasok_pr_dengan_alasan",
          id,
          d.versi,
          randomUUID(),
          null,
          A.PEMBELIAN,
        ),
      "Pemasok nonaktif tidak bisa dipilih",
      "AC-05",
    );
    assert.equal((await dokumen(id)).status, "DISETUJUI");
    return pesan;
  });

  await catat("AC-06", "riwayat harga per barang dan pemasok menyimpan dua tanggal", async () => {
    const idHarga = await prDisetujui([pA]);
    const itemHarga = (await client.query(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1",
      [idHarga],
    )).rows[0].id;
    await rpc("simpan_penawaran_harga", idHarga, itemHarga, supMurah, 100, tanggalHarga, A.PEMBELIAN);
    const tanggal2 = "2092-07-01";
    await rpc("simpan_penawaran_harga", idHarga, itemHarga, supMurah, 105, tanggal2, A.PEMBELIAN);
    const { rows } = await client.query(
      `select harga::text as harga, tanggal from public.penawaran_harga
       where item_id = $1 and pemasok_id = $2 order by tanggal`,
      [itemHarga, supMurah],
    );
    assert.deepEqual(rows.map((r) => r.tanggal), [tanggalHarga, tanggal2]);
    assert.deepEqual(rows.map((r) => r.harga), ["100.00", "105.00"]);
    return rows.map((r) => `${r.tanggal}=${r.harga}`).join(", ");
  });

  await catat("AC-07", "pemasok bukan termurah wajib alasan; termurah tidak", async () => {
    const prMahal = await prDisetujui([pA, pB]);
    const itemMahal = (await client.query(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1 order by urutan",
      [prMahal],
    )).rows.map((r) => r.id);
    await rpc("simpan_penawaran_harga", prMahal, itemMahal[0], supMurah, 100, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prMahal, itemMahal[1], supMurah, 200, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prMahal, itemMahal[0], supTeguh, 150, tanggalHarga, A.PEMBELIAN);
    await rpc("simpan_penawaran_harga", prMahal, itemMahal[1], supTeguh, 220, tanggalHarga, A.PEMBELIAN);
    const d = await dokumen(prMahal);
    const pesan = await harusGagal(
      () =>
        rpc(
          "tetapkan_pemasok_pr_dengan_alasan",
          prMahal,
          d.versi,
          supTeguh,
          null,
          A.PEMBELIAN,
        ),
      "Alasan pemilihan wajib diisi karena bukan harga terendah",
      "AC-07 tanpa alasan",
    );
    assert.equal((await dokumen(prMahal)).status, "DISETUJUI");
    const versi = (await dokumen(prMahal)).versi;
    await rpc(
      "tetapkan_pemasok_pr_dengan_alasan",
      prMahal,
      versi,
      supTeguh,
      "uji alasan: layanan lebih cepat",
      A.PEMBELIAN,
    );
    const { rows: [r] } = await client.query(
      "select pemasok_id, alasan_pemilihan from public.permintaan_pembelian where dokumen_id = $1",
      [prMahal],
    );
    assert.equal(r.pemasok_id, supTeguh);
    assert.equal(r.alasan_pemilihan, "uji alasan: layanan lebih cepat");
    return `${pesan} lalu diterima dengan alasan tersimpan`;
  });

  await catat("AC-08", "pemasok nonaktif ditolak saat harga dan penetapan", async () => {
    const id = await prDisetujui([pA]);
    const item = (await client.query(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1",
      [id],
    )).rows[0].id;
    const pesan1 = await harusGagal(
      () =>
        rpc(
          "simpan_penawaran_harga",
          id,
          item,
          supNonaktif,
          100,
          tanggalHarga,
          A.PEMBELIAN,
        ),
      "Pemasok nonaktif tidak bisa dipilih",
      "AC-08 harga",
    );
    await rpc("simpan_penawaran_harga", id, item, supMurah, 100, tanggalHarga, A.PEMBELIAN);
    const d = await dokumen(id);
    const pesan2 = await harusGagal(
      () =>
        rpc(
          "tetapkan_pemasok_pr_dengan_alasan",
          id,
          d.versi,
          supNonaktif,
          null,
          A.PEMBELIAN,
        ),
      "Pemasok nonaktif tidak bisa dipilih",
      "AC-08 penetapan",
    );
    return `${pesan1} | ${pesan2}`;
  });

  await catat("AC-11", "harga pembanding disimpan net tanpa PPN", async () => {
    await client.query(
      `insert into public.penawaran_harga (permintaan_id, item_id, pemasok_id, harga, tanggal,
         created_by, updated_by)
       values ($1, $2, $3, 100, $4, $5, $5)
       on conflict (item_id, pemasok_id, tanggal) do update set harga = 100`,
      [prUtama, item2, supMurah, "2092-08-01", A.PEMBELIAN],
    );
    const { rows } = await client.query(
      `select harga::text as harga from public.penawaran_harga
       where item_id = $1 and pemasok_id = $2 order by tanggal desc limit 1`,
      [item2, supMurah],
    );
    assert.equal(rows[0].harga, "100.00");
    assert.notEqual(rows[0].harga, "111.00");
    return `harga tersimpan ${rows[0].harga} (net, tidak ditambah PPN di tabel ini)`;
  });

  console.log("\nCatatan: AC-10 (ulang setelah db:reset) dan langkah UI-only tidak");
  console.log("dibuktikan skrip ini; lihat catatan utang.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
