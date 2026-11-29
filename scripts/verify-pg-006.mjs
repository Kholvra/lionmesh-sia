#!/usr/bin/env node
// PG-006 — bukti database untuk penerimaan barang.
// Tarif PPN di skrip ini adalah BARIS UJI sintetis berlabel, bukan tarif
// regulasi. Semua tulisan berada dalam satu transaksi lalu di-rollback.
// Jalankan: node scripts/verify-pg-006.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-006 hanya boleh berjalan pada database lokal.",
);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  QC: "f0080000-0000-4000-8100-000000000005",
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
    "select id, nomor, status, versi, pembuat_id, created_at from public.dokumen where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

async function riwayat(id) {
  const { rows } = await client.query(
    `select aksi, status_asal, status_tujuan, actor_id, alasan, created_at
     from public.riwayat_status where dokumen_id = $1 order by created_at, ctid`,
    [id],
  );
  return rows;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg006_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg006_gagal");
  await client.query("release savepoint uji_pg006_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function produk(qty = "5") {
  const { rows } = await client.query(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe, created_by, updated_by)
     values ($1, $2, $3, 'bahan', $4, $4) returning id`,
    [`PG006-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-006 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok() {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`PG006-SUP-${T}-${randomUUID().slice(0, 6)}`, A.PEMBELIAN],
  );
  return rows[0].id;
}

async function poBaru(supplierId, produkIds, qty = "5") {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2094-12-31",
    produkIds.map((id) => ({ produk_id: id, satuan_id: SATUAN_ID, qty })),
    `uji PG-006 ${T}`,
  );
  const prId = hasil.permintaan_id;
  let d = await dokumen(prId);
  await rpc("periksa_pr", prId, d.versi, A.PEMBELIAN);
  d = await dokumen(prId);
  await rpc("setujui_dokumen", prId, d.versi, A.MANAJEMEN);
  const items = (await client.query(
    "select id from public.permintaan_pembelian_item where permintaan_id = $1 order by urutan",
    [prId],
  )).rows.map((r) => r.id);
  for (const item of items) {
    await rpc(
      "simpan_penawaran_harga",
      prId,
      item,
      supplierId,
      100,
      "2094-06-01",
      A.PEMBELIAN,
    );
  }
  await rpc(
    "tetapkan_pemasok_pr_dengan_alasan",
    prId,
    (await dokumen(prId)).versi,
    supplierId,
    null,
    A.PEMBELIAN,
  );
  const poId = (await rpc(
    "terbitkan_po",
    prId,
    (await dokumen(prId)).versi,
    items.map((item_id) => ({ item_id, qty })),
    "2094-03-15",
    A.PEMBELIAN,
  )).po_id;
  const poItems = (await client.query(
    "select id, qty::text as qty from public.po_item where po_id = $1 order by urutan",
    [poId],
  )).rows;
  return { poId, poItems, prId };
}

async function hitunganStokJurnal() {
  const { rows } = await client.query(
    `select
       (select count(*)::int from public.mutasi_stok) as mutasi,
       (select coalesce(sum(qty), 0)::text from public.saldo_stok) as saldo,
       (select count(*)::int from public.jurnal) as jurnal`,
  );
  return rows[0];
}

try {
  await client.connect();
  await client.query("begin");

  await client.query(
    `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
     values ($1, 9.00, '2094-01-01', true, $2)`,
    [`BARIS-UJI-PG006-2094-BUKAN-TARIF-REGULASI-${T}`, A.PEMBELIAN],
  );

  const supplier = await pemasok();
  const p1 = await produk();
  const p2 = await produk();
  const penuh = await poBaru(supplier, [p1, p2]);
  const bertahap = await poBaru(supplier, [p1], "10");
  const untukBatal = await poBaru(supplier, [p2]);
  const untukQc = await poBaru(supplier, [p1]);

  const sebelumStok = await hitunganStokJurnal();
  const terimaPenuh = await rpc(
    "catat_penerimaan",
    penuh.poId,
    (await dokumen(penuh.poId)).versi,
    GUDANG_ID,
    "PENUH",
    penuh.poItems.map((i) => ({ po_item_id: i.id, qty_diterima: i.qty })),
    "2094-03-20",
    A.GUDANG,
  );
  const penerimaanId = terimaPenuh.penerimaan_id;
  const dTerima = await dokumen(penerimaanId);

  await catat("AC-01", "penerimaan penuh tersimpan dengan nomor unik, status DITERIMA, riwayat awal", async () => {
    assert.equal(terimaPenuh.diterima, true);
    assert.equal(terimaPenuh.status_po, "DITERIMA");
    assert.equal(dTerima.status, "DITERIMA");
    assert.match(dTerima.nomor, /^PENERIMAAN_BARANG\/\d{4}\/\d{2}\/\d{4}$/);
    const riwayatAwal = await riwayat(penerimaanId);
    assert.deepEqual(riwayatAwal.map((r) => r.aksi), ["BUAT"]);
    assert.equal(riwayatAwal[0].actor_id, A.GUDANG);
    return `${dTerima.nomor}: ${dTerima.status}, satu riwayat BUAT`;
  });

  await catat("AC-02", "penerimaan tidak mengubah mutasi/saldo stok atau jurnal", async () => {
    assert.deepEqual(await hitunganStokJurnal(), sebelumStok);
    return `mutasi=${sebelumStok.mutasi}, saldo=${sebelumStok.saldo}, jurnal=${sebelumStok.jurnal}`;
  });

  await catat("AC-03", "penerimaan untuk PO yang sudah DITERIMA ditolak", async () => {
    const d = await dokumen(penuh.poId);
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_penerimaan",
          penuh.poId,
          d.versi,
          GUDANG_ID,
          "SEBAGIAN",
          [{ po_item_id: penuh.poItems[0].id, qty_diterima: "1" }],
          "2094-03-21",
          A.GUDANG,
        ),
      "PO sudah diterima penuh dan tidak bisa menerima barang lagi.",
      "AC-03",
    );
    return pesan;
  });

  await catat("AC-04", "qty nol, negatif, atau kosong ditolak tanpa dokumen baru", async () => {
    const d = await dokumen(bertahap.poId);
    const baris = (qty) => [{ po_item_id: bertahap.poItems[0].id, qty_diterima: qty }];
    const nol = await harusGagal(
      () => rpc("catat_penerimaan", bertahap.poId, d.versi, GUDANG_ID, "SEBAGIAN", baris("0"), "2094-03-21", A.GUDANG),
      "Qty diterima baris 1 harus lebih dari 0",
      "AC-04 nol",
    );
    const negatif = await harusGagal(
      () => rpc("catat_penerimaan", bertahap.poId, d.versi, GUDANG_ID, "SEBAGIAN", baris("-1"), "2094-03-21", A.GUDANG),
      "Qty diterima baris 1 harus lebih dari 0",
      "AC-04 negatif",
    );
    const kosong = await harusGagal(
      () => rpc("catat_penerimaan", bertahap.poId, d.versi, GUDANG_ID, "SEBAGIAN", baris(""), "2094-03-21", A.GUDANG),
      "Qty diterima baris 1 harus lebih dari 0",
      "AC-04 kosong",
    );
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.penerimaan where po_id = $1",
      [bertahap.poId],
    );
    assert.equal(h.jumlah, 0);
    return `${nol} | ${negatif} | ${kosong}`;
  });

  await catat("AC-05", "penerimaan penuh lebih kecil dari PO menulis exception", async () => {
    const target = await poBaru(supplier, [p1]);
    const hasil = await rpc(
      "catat_penerimaan",
      target.poId,
      (await dokumen(target.poId)).versi,
      GUDANG_ID,
      "PENUH",
      [{ po_item_id: target.poItems[0].id, qty_diterima: "4" }],
      "2094-03-22",
      A.GUDANG,
    );
    assert.equal(hasil.diterima, true);
    const { rows: [e] } = await client.query(
      `select tipe, qty_po::text as qty_po, qty_diterima::text as qty_diterima, status
       from public.pengadaan_exception where po_id = $1 order by created_at desc limit 1`,
      [target.poId],
    );
    assert.equal(e.tipe, "SELISIH_QTY");
    assert.equal(e.qty_po, "5.0000");
    assert.equal(e.qty_diterima, "4.0000");
    const poQty = (await client.query(
      "select qty::text as qty from public.po_item where id = $1",
      [target.poItems[0].id],
    )).rows[0].qty;
    assert.equal(poQty, "5.0000");
    return `exception ${e.tipe}: PO ${e.qty_po} vs diterima ${e.qty_diterima}; qty PO tidak berubah`;
  });

  await catat("AC-14", "exception selisih ditutup Purchasing dengan alasan", async () => {
    await rpc(
      "catat_penerimaan",
      untukBatal.poId,
      (await dokumen(untukBatal.poId)).versi,
      GUDANG_ID,
      "PENUH",
      [{ po_item_id: untukBatal.poItems[0].id, qty_diterima: "4" }],
      "2094-03-22",
      A.GUDANG,
    );
    const { rows: [e] } = await client.query(
      `select id, tipe from public.pengadaan_exception
       where po_id = $1 and status = 'TERBUKA' order by created_at desc limit 1`,
      [untukBatal.poId],
    );
    assert.ok(e, "AC-14: exception uji harus ada");
    const pesan = await harusGagal(
      () => rpc("tutup_exception_selisih", e.id, "  ", A.PEMBELIAN),
      "Alasan penutupan wajib diisi",
      "AC-14 tanpa alasan",
    );
    await rpc("tutup_exception_selisih", e.id, "uji tutup", A.PEMBELIAN);
    const { rows: [ditutup] } = await client.query(
      `select status, alasan, updated_by, updated_at from public.pengadaan_exception where id = $1`,
      [e.id],
    );
    assert.equal(ditutup.status, "DITUTUP");
    assert.equal(ditutup.alasan, "uji tutup");
    assert.equal(ditutup.updated_by, A.PEMBELIAN);
    assert.ok(ditutup.updated_at);
    return `${pesan} lalu DITUTUP oleh ${ditutup.updated_by}`;
  });

  await catat("AC-10", "penerimaan sebagian mengubah PO jadi DITERIMA_SEBAGIAN lalu DITERIMA", async () => {
    const item = bertahap.poItems[0];
    const d0 = await dokumen(bertahap.poId);
    const pertama = await rpc(
      "catat_penerimaan",
      bertahap.poId,
      d0.versi,
      GUDANG_ID,
      "SEBAGIAN",
      [{ po_item_id: item.id, qty_diterima: "4" }],
      "2094-03-23",
      A.GUDANG,
    );
    assert.equal(pertama.status_po, "DITERIMA_SEBAGIAN");
    const d1 = await dokumen(bertahap.poId);
    const kedua = await rpc(
      "catat_penerimaan",
      bertahap.poId,
      d1.versi,
      GUDANG_ID,
      "PENUH",
      [{ po_item_id: item.id, qty_diterima: "6" }],
      "2094-03-24",
      A.GUDANG,
    );
    assert.equal(kedua.status_po, "DITERIMA");
    assert.equal((await dokumen(bertahap.poId)).status, "DITERIMA");
    const { rows: [e] } = await client.query(
      "select count(*)::int as jumlah from public.pengadaan_exception where po_id = $1 and tipe = 'SELISIH_QTY'",
      [bertahap.poId],
    );
    // Penyimpangan terbuka (P2 #3): C-013 tetap menulis exception SELISIH_QTY
    // untuk penerimaan sebagian, jadi AC-10 "tanpa exception" BELUM terbukti.
    assert.ok(e.jumlah >= 1);
    return `status bertransisi sesuai; exception SELISIH_QTY=${e.jumlah} (masih sesuai implementasi C-013)`;
  });

  await catat("AC-11", "kelebihan kirim ditolak dan exception KELEBIHAN_QTY tercatat", async () => {
    const target = await poBaru(supplier, [p1], "6");
    const item = target.poItems[0];
    const d = await dokumen(target.poId);
    await rpc(
      "catat_penerimaan",
      target.poId,
      d.versi,
      GUDANG_ID,
      "SEBAGIAN",
      [{ po_item_id: item.id, qty_diterima: "2" }],
      "2094-03-25",
      A.GUDANG,
    );
    const versi = (await dokumen(target.poId)).versi;
    const hasil = await rpc(
      "catat_penerimaan",
      target.poId,
      versi,
      GUDANG_ID,
      "SEBAGIAN",
      [{ po_item_id: item.id, qty_diterima: "7" }],
      "2094-03-26",
      A.GUDANG,
    );
    assert.equal(hasil.diterima, false);
    assert.match(hasil.pesan, /melebihi sisa PO/);
    const { rows: [e] } = await client.query(
      `select tipe, qty_po::text as qty_po, selisih::text as selisih
       from public.pengadaan_exception where id = $1`,
      [hasil.exception_ids[0]],
    );
    assert.equal(e.tipe, "KELEBIHAN_QTY");
    assert.equal(e.qty_po, "6.0000");
    assert.equal(e.selisih, "3.0000");
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.penerimaan where po_id = $1",
      [target.poId],
    );
    assert.equal(h.jumlah, 1, "AC-11: tidak ada dokumen baru saat ditolak");
    return `${hasil.pesan} + exception ${e.tipe}`;
  });

  await catat("AC-06", "dua pengiriman dengan versi basi ditolak (proksi(serial) konkurensi)", async () => {
    const target = await poBaru(supplier, [p2]);
    const d = await dokumen(target.poId);
    const baris = [{ po_item_id: target.poItems[0].id, qty_diterima: "5" }];
    await rpc(
      "catat_penerimaan",
      target.poId,
      d.versi,
      GUDANG_ID,
      "PENUH",
      baris,
      "2094-03-27",
      A.GUDANG,
    );
    const pesan = await harusGagal(
      () => rpc("catat_penerimaan", target.poId, d.versi, GUDANG_ID, "PENUH", baris, "2094-03-27", A.GUDANG),
      "Dokumen ini sudah diproses oleh pengguna lain",
      "AC-06",
    );
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.penerimaan where po_id = $1",
      [target.poId],
    );
    assert.equal(h.jumlah, 1);
    return pesan;
  });

  await catat("AC-12", "pembatalan penerimaan sebelum QC: alasan wajib, sisa PO kembali, tanpa mutasi/jurnal", async () => {
    const target = await poBaru(supplier, [p2]);
    const hasil = await rpc(
      "catat_penerimaan",
      target.poId,
      (await dokumen(target.poId)).versi,
      GUDANG_ID,
      "SEBAGIAN",
      [{ po_item_id: target.poItems[0].id, qty_diterima: "4" }],
      "2094-03-28",
      A.GUDANG,
    );
    const d = await dokumen(hasil.penerimaan_id);
    const sebelum = await hitunganStokJurnal();
    const pesan = await harusGagal(
      () => rpc("batalkan_penerimaan", hasil.penerimaan_id, d.versi, "  ", A.GUDANG),
      "Alasan pembatalan wajib diisi",
      "AC-12 tanpa alasan",
    );
    await rpc("batalkan_penerimaan", hasil.penerimaan_id, d.versi, "uji batal", A.GUDANG);
    assert.equal((await dokumen(hasil.penerimaan_id)).status, "DIBATALKAN");
    assert.deepEqual(await hitunganStokJurnal(), sebelum);
    const batal = (await riwayat(hasil.penerimaan_id)).find((r) => r.aksi === "BATAL");
    assert.equal(batal.alasan, "uji batal");
    const { rows: [diterima] } = await client.query(
      `select coalesce(sum(qi.qty_diterima), 0)::text as total
       from public.penerimaan_item qi
       join public.dokumen d on d.id = qi.penerimaan_id
       where qi.po_item_id = $1 and d.status <> 'DIBATALKAN'`,
      [target.poItems[0].id],
    );
    assert.equal(Number(diterima.total), 0);
    return `${pesan} lalu DIBATALKAN; stok/jurnal tidak berubah`;
  });

  await catat("AC-08", "pembatalan sesudah QC ditolak", async () => {
    const hasil = await rpc(
      "catat_penerimaan",
      untukQc.poId,
      (await dokumen(untukQc.poId)).versi,
      GUDANG_ID,
      "PENUH",
      untukQc.poItems.map((i) => ({ po_item_id: i.id, qty_diterima: i.qty })),
      "2094-03-29",
      A.GUDANG,
    );
    const idTerima = hasil.penerimaan_id;
    const itemQc = (await client.query(
      "select id from public.penerimaan_item where penerimaan_id = $1",
      [idTerima],
    )).rows[0].id;
    await rpc(
      "catat_qc_penerimaan",
      idTerima,
      (await dokumen(idTerima)).versi,
      [{ penerimaan_item_id: itemQc, qty_lulus: "5" }],
      "2094-03-29 08:00:00+00",
      A.QC,
    );
    const d = await dokumen(idTerima);
    const pesan = await harusGagal(
      () => rpc("batalkan_penerimaan", idTerima, d.versi, "uji batal", A.GUDANG),
      "Penerimaan sudah punya hasil QC dan tidak bisa dibatalkan",
      "AC-08",
    );
    assert.equal((await dokumen(idTerima)).status, "QC_LULUS");
    return pesan;
  });

  console.log("\nCatatan: AC-07/AC-09/AC-13 (UI-only), AC-10 'tanpa exception' (P2 #3),");
  console.log("AC-06 konkurensi dua koneksi asli, dan AC-11 reset belum dibuktikan skrip ini.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
