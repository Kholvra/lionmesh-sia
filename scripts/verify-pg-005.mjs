#!/usr/bin/env node
// PG-005 — bukti database untuk penerbitan dan pembatalan PO.
// Tarif PPN pada skrip ini adalah BARIS UJI berlabel jelas dengan angka
// sintetis; bukan nilai regulasi dan bukan seed produksi (P2 #5).
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-005.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-005 hanya boleh berjalan pada database lokal.",
);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
};
const GUDANG_ID = "f0080000-0000-4000-8000-000000000002";
const SATUAN_ID = "f0080000-0000-4000-8000-000000000001";
const TARIF_A = "2093-01-01";
const TARIF_B = "2093-07-01";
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
  await client.query("savepoint uji_pg005_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg005_gagal");
  await client.query("release savepoint uji_pg005_gagal");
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
    [`PG005-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-005 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok() {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`PG005-SUP-${T}-${randomUUID().slice(0, 6)}`, A.PEMBELIAN],
  );
  return rows[0].id;
}

async function rantaiDisetujui(supplierId, produkIds) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2093-12-31",
    produkIds.map((id) => ({ produk_id: id, satuan_id: SATUAN_ID, qty: "5" })),
    `uji PG-005 ${T}`,
  );
  const prId = hasil.permintaan_id;
  const d = await dokumen(prId);
  await rpc("periksa_pr", prId, d.versi, A.PEMBELIAN);
  const menunggu = await dokumen(prId);
  await rpc("setujui_dokumen", prId, menunggu.versi, A.MANAJEMEN);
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
      "2093-06-01",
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
  return { prId, items };
}

async function hitungan() {
  const { rows } = await client.query(
    `select
       (select count(*)::int from public.mutasi_stok) as mutasi,
       (select coalesce(sum(qty), 0)::text from public.saldo_stok) as saldo_qty,
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(d.kredit - d.debit), 0)::text
          from public.detail_jurnal d join public.akun a on a.id = d.akun_id
          where a.peran = 'utang_usaha') as utang`,
  );
  return rows[0];
}

try {
  await client.connect();
  await client.query("begin");

  // Dua versi tarif UJI sintetis — bukan angka regulasi (P2 #5).
  for (const [tanggal, persen] of [[TARIF_A, "7.25"], [TARIF_B, "12.50"]]) {
    await client.query(
      `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
       values ($1, $2, $3, true, $4)`,
      [`BARIS-UJI-PG005-${T}-${tanggal}-BUKAN-TARIF-REGULASI`, persen, tanggal, A.PEMBELIAN],
    );
  }

  const p1 = await produk();
  const p2 = await produk();
  const supplier = await pemasok();
  const rantaiA = await rantaiDisetujui(supplier, [p1, p2]);
  const barisPo = rantaiA.items.map((item_id) => ({ item_id, qty: "5" }));

  const hasilPo = await rpc(
    "terbitkan_po",
    rantaiA.prId,
    (await dokumen(rantaiA.prId)).versi,
    barisPo,
    "2093-03-15",
    A.PEMBELIAN,
  );
  const poId = hasilPo.po_id;

  await catat("AC-01", "PO terbit dari permintaan PEMASOK_DITETAPKAN; PR ikut DITERBITKAN", async () => {
    const po = await dokumen(poId);
    const pr = await dokumen(rantaiA.prId);
    assert.equal(po.status, "DITERBITKAN");
    assert.match(po.nomor, /^PURCHASE_ORDER\/\d{4}\/\d{2}\/\d{4}$/);
    assert.equal(pr.status, "DITERBITKAN");
    const { rows: [r] } = await client.query(
      "select permintaan_id, pemasok_id from public.po where dokumen_id = $1",
      [poId],
    );
    assert.equal(r.permintaan_id, rantaiA.prId);
    assert.equal(r.pemasok_id, supplier);
    return `${po.nomor}; PR ${pr.nomor}=${pr.status}`;
  });

  await catat("AC-02", "PPN per baris memakai tarif berversi yang berlaku pada tanggal PO", async () => {
    const { rows } = await client.query(
      "select ppn_persen::text as persen from public.po_item where po_id = $1 order by urutan",
      [poId],
    );
    assert.deepEqual(rows.map((r) => r.persen), ["7.25", "7.25"]);
    const rantaiB = await rantaiDisetujui(supplier, [p1]);
    await rpc(
      "terbitkan_po",
      rantaiB.prId,
      (await dokumen(rantaiB.prId)).versi,
      [{ item_id: rantaiB.items[0], qty: "5" }],
      "2093-08-15",
      A.PEMBELIAN,
    );
    const { rows: [baris] } = await client.query(
      `select ppn_persen::text as persen from public.po_item
       where po_id = (select dokumen_id from public.po where permintaan_id = $1)`,
      [rantaiB.prId],
    );
    assert.equal(baris.persen, "12.50");
    return `tarif uji A 7.25% → PO Maret; tarif uji B 12.50% → PO Agustus`;
  });

  await catat("AC-03", "permintaan DITOLAK atau DIBATALKAN tidak bisa menjadi PO", async () => {
    const ditolak = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      "2093-12-31",
      [{ produk_id: p1, satuan_id: SATUAN_ID, qty: "1" }],
    );
    const idDitolak = ditolak.permintaan_id;
    let d = await dokumen(idDitolak);
    await rpc("periksa_pr", idDitolak, d.versi, A.PEMBELIAN);
    d = await dokumen(idDitolak);
    await rpc("tolak_dokumen", idDitolak, d.versi, A.MANAJEMEN, "uji tolak PO");
    d = await dokumen(idDitolak);
    const pesan1 = await harusGagal(
      () => rpc("terbitkan_po", idDitolak, d.versi, [], "2093-03-15", A.PEMBELIAN),
      "Permintaan yang ditolak tidak bisa dijadikan PO",
      "AC-03 ditolak",
    );
    const dibatalkan = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      "2093-12-31",
      [{ produk_id: p1, satuan_id: SATUAN_ID, qty: "1" }],
    );
    const idBatal = dibatalkan.permintaan_id;
    d = await dokumen(idBatal);
    await rpc("batalkan_pr", idBatal, d.versi, "uji batal PO", A.GUDANG);
    d = await dokumen(idBatal);
    const pesan2 = await harusGagal(
      () => rpc("terbitkan_po", idBatal, d.versi, [], "2093-03-15", A.PEMBELIAN),
      "Permintaan yang dibatalkan tidak bisa dijadikan PO",
      "AC-03 dibatalkan",
    );
    return `${pesan1} | ${pesan2}`;
  });

  await catat("AC-04", "tanpa pemasok ditetapkan penerbitan ditolak", async () => {
    const hasil = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      "2093-12-31",
      [{ produk_id: p1, satuan_id: SATUAN_ID, qty: "1" }],
    );
    const id = hasil.permintaan_id;
    let d = await dokumen(id);
    await rpc("periksa_pr", id, d.versi, A.PEMBELIAN);
    d = await dokumen(id);
    await rpc("setujui_dokumen", id, d.versi, A.MANAJEMEN);
    d = await dokumen(id);
    const pesan = await harusGagal(
      () => rpc("terbitkan_po", id, d.versi, [], "2093-03-15", A.PEMBELIAN),
      "Pilih pemasok sebelum menerbitkan PO",
      "AC-04",
    );
    assert.equal((await dokumen(id)).status, "DISETUJUI");
    return pesan;
  });

  await catat("AC-05", "PO tanpa baris dan dengan qty nol ditolak", async () => {
    const rantai = await rantaiDisetujui(supplier, [p1]);
    const d = await dokumen(rantai.prId);
    const pesan1 = await harusGagal(
      () => rpc("terbitkan_po", rantai.prId, d.versi, [], "2093-03-15", A.PEMBELIAN),
      "PO harus memuat minimal satu barang",
      "AC-05 tanpa baris",
    );
    const pesan2 = await harusGagal(
      () =>
        rpc(
          "terbitkan_po",
          rantai.prId,
          d.versi,
          [{ item_id: rantai.items[0], qty: "0" }],
          "2093-03-15",
          A.PEMBELIAN,
        ),
      "Qty baris 1 harus lebih dari 0",
      "AC-05 qty nol",
    );
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.po where permintaan_id = $1",
      [rantai.prId],
    );
    assert.equal(h.jumlah, 0);
    return `${pesan1} | ${pesan2}`;
  });

  await catat("AC-06 dan AC-07", "penerbitan PO tidak mengubah stok, jurnal, maupun utang", async () => {
    const rantai = await rantaiDisetujui(supplier, [p2]);
    const sebelum = await hitungan();
    await rpc(
      "terbitkan_po",
      rantai.prId,
      (await dokumen(rantai.prId)).versi,
      [{ item_id: rantai.items[0], qty: "5" }],
      "2093-03-15",
      A.PEMBELIAN,
    );
    const sesudah = await hitungan();
    assert.deepEqual(sesudah, sebelum);
    return `mutasi=${sesudah.mutasi}, jurnal=${sesudah.jurnal}, utang=${sesudah.utang} (sama)`;
  });

  await catat("AC-09", "riwayat PO ditulis saat terbit; konfirmasi bukan status", async () => {
    const riwayatPo = await riwayat(poId);
    assert.deepEqual(riwayatPo.map((r) => r.aksi), ["BUAT"]);
    assert.equal(riwayatPo[0].actor_id, A.PEMBELIAN);
    assert.ok(riwayatPo[0].created_at);
    await rpc(
      "catat_konfirmasi_po",
      poId,
      "uji konfirmasi pemasok",
      A.PEMBELIAN,
    );
    const { rows: [r] } = await client.query(
      "select catatan_konfirmasi from public.po where dokumen_id = $1",
      [poId],
    );
    assert.equal(r.catatan_konfirmasi, "uji konfirmasi pemasok");
    assert.deepEqual((await riwayat(poId)).map((x) => x.aksi), ["BUAT"]);
    return "riwayat BUAT + catatan teks konfirmasi (tanpa baris status baru)";
  });

  await catat("AC-12", "pembatalan tanpa alasan ditolak", async () => {
    const d = await dokumen(poId);
    const pesan = await harusGagal(
      () => rpc("batalkan_po_dengan_permintaan", poId, d.versi, "  ", A.PEMBELIAN),
      "Alasan pembatalan wajib diisi",
      "AC-12",
    );
    assert.equal((await dokumen(poId)).status, "DITERBITKAN");
    return pesan;
  });

  await catat("AC-14", "pembatalan setelah penerimaan pertama ditolak", async () => {
    const rantai = await rantaiDisetujui(supplier, [p1]);
    const hasil = await rpc(
      "terbitkan_po",
      rantai.prId,
      (await dokumen(rantai.prId)).versi,
      [{ item_id: rantai.items[0], qty: "5" }],
      "2093-03-15",
      A.PEMBELIAN,
    );
    const idPo = hasil.po_id;
    const poItem = (await client.query(
      "select id from public.po_item where po_id = $1",
      [idPo],
    )).rows[0].id;
    await rpc(
      "catat_penerimaan",
      idPo,
      (await dokumen(idPo)).versi,
      GUDANG_ID,
      "SEBAGIAN",
      [{ po_item_id: poItem, qty_diterima: "2" }],
      "2093-03-20",
      A.GUDANG,
    );
    const d = await dokumen(idPo);
    const pesan = await harusGagal(
      () =>
        rpc(
          "batalkan_po_dengan_permintaan",
          idPo,
          d.versi,
          "uji batal sesudah terima",
          A.PEMBELIAN,
        ),
      "PO sudah ada penerimaan dan tidak bisa dibatalkan",
      "AC-14",
    );
    assert.equal((await dokumen(idPo)).status, "DITERIMA_SEBAGIAN");
    return pesan;
  });

  await catat("AC-15", "PR yang sudah menjadi PO tidak bisa dibatalkan pemohon", async () => {
    const d = await dokumen(rantaiA.prId);
    const pesan = await harusGagal(
      () => rpc("batalkan_pr", rantaiA.prId, d.versi, "uji batal PR", A.GUDANG),
      "Permintaan sudah menjadi PO. Batalkan PO lebih dulu.",
      "AC-15",
    );
    assert.equal((await dokumen(rantaiA.prId)).status, "DITERBITKAN");
    return pesan;
  });

  await catat("AC-10 dan AC-13", "pembatalan PO mengubah PO dan PR; PR lama tidak bisa diterbitkan ulang", async () => {
    const rantai = await rantaiDisetujui(supplier, [p1]);
    const idPo = (await rpc(
      "terbitkan_po",
      rantai.prId,
      (await dokumen(rantai.prId)).versi,
      [{ item_id: rantai.items[0], qty: "5" }],
      "2093-03-15",
      A.PEMBELIAN,
    )).po_id;
    const dPo = await dokumen(idPo);
    await rpc(
      "batalkan_po_dengan_permintaan",
      idPo,
      dPo.versi,
      "uji batal",
      A.PEMBELIAN,
    );
    assert.equal((await dokumen(idPo)).status, "DIBATALKAN");
    assert.equal((await dokumen(rantai.prId)).status, "DIBATALKAN");
    for (const id of [idPo, rantai.prId]) {
      const batal = (await riwayat(id)).find((r) => r.aksi === "BATAL");
      assert.equal(batal.alasan, "uji batal");
      assert.ok(batal.created_at);
    }
    const dPr = await dokumen(rantai.prId);
    const pesan = await harusGagal(
      () => rpc("terbitkan_po", rantai.prId, dPr.versi, [], "2093-03-15", A.PEMBELIAN),
      "Permintaan yang dibatalkan tidak bisa dijadikan PO",
      "AC-13",
    );
    const rantaiBaru = await rantaiDisetujui(supplier, [p1]);
    await rpc(
      "terbitkan_po",
      rantaiBaru.prId,
      (await dokumen(rantaiBaru.prId)).versi,
      [{ item_id: rantaiBaru.items[0], qty: "5" }],
      "2093-03-15",
      A.PEMBELIAN,
    );
    assert.equal(
      (await dokumen((await client.query(
        "select dokumen_id from public.po where permintaan_id = $1",
        [rantaiBaru.prId],
      )).rows[0].dokumen_id)).status,
      "DITERBITKAN",
    );
    return `${pesan} | permintaan baru berhasil menjadi PO`;
  });

  console.log("\nCatatan: AC-08 (edit PO lewat UI/action), AC-11 (ulang setelah db:reset),");
  console.log("AC-10 verifikasi reset penuh, dan screenshot UI tidak dibuktikan skrip ini.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
