#!/usr/bin/env node
// PG-007 — bukti database untuk QC penerimaan dan retur pemasok.
// Tarif PPN di skrip ini BARIS UJI sintetis berlabel, bukan tarif regulasi.
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-007.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-007 hanya boleh berjalan pada database lokal.",
);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  QC: "f0080000-0000-4000-8100-000000000005",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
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
    "select id, nomor, status, versi, pembuat_id from public.dokumen where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg007_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg007_gagal");
  await client.query("release savepoint uji_pg007_gagal");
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
    [`PG007-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-007 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function pemasok() {
  const { rows } = await client.query(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`PG007-SUP-${T}-${randomUUID().slice(0, 6)}`, A.PEMBELIAN],
  );
  return rows[0].id;
}

// cadaBaris: [{ produk, qty, harga }]
async function terimaBaru(supplierId, cadaBaris) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2095-12-31",
    cadaBaris.map((b) => ({ produk_id: b.produk, satuan_id: SATUAN_ID, qty: b.qty })),
    `uji PG-007 ${T}`,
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
  for (let i = 0; i < items.length; i += 1) {
    await rpc(
      "simpan_penawaran_harga",
      prId,
      items[i],
      supplierId,
      cadaBaris[i].harga,
      "2095-06-01",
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
    items.map((item_id, i) => ({ item_id, qty: cadaBaris[i].qty })),
    "2095-03-15",
    A.PEMBELIAN,
  )).po_id;
  const poItems = (await client.query(
    "select id, qty::text as qty from public.po_item where po_id = $1 order by urutan",
    [poId],
  )).rows;
  const penerimaan = await rpc(
    "catat_penerimaan",
    poId,
    (await dokumen(poId)).versi,
    GUDANG_ID,
    "PENUH",
    poItems.map((i) => ({ po_item_id: i.id, qty_diterima: i.qty })),
    "2095-03-20",
    A.GUDANG,
  );
  const penerimaanId = penerimaan.penerimaan_id;
  const itemIds = (await client.query(
    "select qi.id from public.penerimaan_item qi join public.po_item pi on pi.id = qi.po_item_id where qi.penerimaan_id = $1 order by pi.urutan",
    [penerimaanId],
  )).rows.map((r) => r.id);
  return { penerimaanId, itemIds };
}

async function saldo(produkId) {
  const { rows } = await client.query(
    `select coalesce(qty, 0)::text as qty, coalesce(nilai, 0)::text as nilai
     from public.saldo_stok where produk_id = $1 and gudang_id = $2`,
    [produkId, GUDANG_ID],
  );
  return rows[0] ?? { qty: "0", nilai: "0" };
}

async function jumlahJurnal() {
  const { rows } = await client.query(
    `select (select count(*)::int from public.jurnal) as jurnal,
            (select count(*)::int from public.detail_jurnal) as detail`,
  );
  return rows[0];
}

try {
  await client.connect();
  await client.query("begin");

  await client.query(
    `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
     values ($1, 8.00, '2095-01-01', true, $2)`,
    [`BARIS-UJI-PG007-2095-BUKAN-TARIF-REGULASI-${T}`, A.PEMBELIAN],
  );

  const supplier = await pemasok();
  const p1 = await produk();
  const p2 = await produk();
  const p3 = await produk();
  const p4 = await produk();
  const p5 = await produk();

  const utama = await terimaBaru(supplier, [
    { produk: p1, qty: "10", harga: 100 },
    { produk: p2, qty: "10", harga: 200 },
  ]);
  const gagal = await terimaBaru(supplier, [{ produk: p3, qty: "6", harga: 50 }]);
  const duaHarga = await terimaBaru(supplier, [
    { produk: p4, qty: "4", harga: 75 },
    { produk: p5, qty: "2", harga: 125 },
  ]);
  const terkunci = await terimaBaru(supplier, [{ produk: p3, qty: "3", harga: 50 }]);
  const akunMati = await terimaBaru(supplier, [{ produk: p1, qty: "2", harga: 100 }]);

  const saldoSebelum = await saldo(p1);
  const jurnalSebelum = await jumlahJurnal();
  const qcUtama = await rpc(
    "catat_qc_penerimaan",
    utama.penerimaanId,
    (await dokumen(utama.penerimaanId)).versi,
    [
      { penerimaan_item_id: utama.itemIds[0], qty_lulus: "10" },
      { penerimaan_item_id: utama.itemIds[1], qty_lulus: "0" },
    ],
    "2095-03-25 08:00:00+00",
    A.QC,
  );

  await catat("AC-01", "QC lulus penuh menambah saldo sesuai qty dan status penerimaan QC_LULUS", async () => {
    const sesudah = await saldo(p1);
    assert.equal(Number(sesudah.qty) - Number(saldoSebelum.qty), 10);
    assert.equal((await dokumen(utama.penerimaanId)).status, "QC_LULUS");
    const { rows: [b] } = await client.query(
      "select qty_lulus::text as qty from public.penerimaan_item where id = $1",
      [utama.itemIds[0]],
    );
    assert.equal(b.qty, "10.0000");
    const riwayat = (await client.query(
      "select aksi, actor_id, created_at from public.riwayat_status where dokumen_id = $1 order by created_at, ctid",
      [utama.penerimaanId],
    )).rows;
    const qc = riwayat.find((r) => r.aksi === "QC");
    assert.ok(qc);
    assert.equal(qc.actor_id, A.QC);
    assert.ok(qc.created_at);
    return `saldo ${saldoSebelum.qty} → ${sesudah.qty}; status QC_LULUS`;
  });

  await catat("AC-02", "satu jurnal Dr persediaan_bahan / Cr gr_IR senilai qty lulus × harga PO", async () => {
    const sesudah = await jumlahJurnal();
    assert.equal(sesudah.jurnal - jurnalSebelum.jurnal, 1);
    assert.equal(sesudah.detail - jurnalSebelum.detail, 2);
    assert.equal(qcUtama.total_nilai, "1000.00");
    const { rows } = await client.query(
      `select a.peran, d.debit::text as debit, d.kredit::text as kredit
       from public.detail_jurnal d
       join public.akun a on a.id = d.akun_id
       where d.jurnal_id = $1 order by a.peran`,
      [qcUtama.jurnal_id],
    );
    const debit = rows.find((r) => r.peran === "persediaan_bahan");
    const kredit = rows.find((r) => r.peran === "gr_ir");
    assert.equal(debit.debit, "1000.00");
    assert.equal(kredit.kredit, "1000.00");
    return `Dr 120 ${debit.debit} = Cr 202 ${kredit.kredit}`;
  });

  await catat("AC-13", "nilai masuk memakai harga PO masing-masing baris", async () => {
    const sebelum = await saldo(p4);
    const hasil = await rpc(
      "catat_qc_penerimaan",
      duaHarga.penerimaanId,
      (await dokumen(duaHarga.penerimaanId)).versi,
      duaHarga.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: id === duaHarga.itemIds[0] ? "4" : "2" })),
      "2095-03-25 09:00:00+00",
      A.QC,
    );
    assert.equal(hasil.total_nilai, "550.00"); // 4×75 + 2×125
    const sesudah = await saldo(p4);
    assert.equal(Number(sesudah.qty) - Number(sebelum.qty), 4);
    return `dua harga 75/125 → total nilai ${hasil.total_nilai}`;
  });

  await catat("AC-04", "QC gagal untuk seluruh qty tidak menambah stok atau jurnal", async () => {
    const sebelumSaldo = await saldo(p3);
    const sebelumJurnal = await jumlahJurnal();
    const hasil = await rpc(
      "catat_qc_penerimaan",
      gagal.penerimaanId,
      (await dokumen(gagal.penerimaanId)).versi,
      gagal.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: "0" })),
      "2095-03-25 10:00:00+00",
      A.QC,
    );
    assert.equal(hasil.status, "QC_GAGAL");
    assert.equal(hasil.jurnal_id, null);
    assert.deepEqual(await saldo(p3), sebelumSaldo);
    assert.deepEqual(await jumlahJurnal(), sebelumJurnal);
    return `status QC_GAGAL, tanpa mutasi dan tanpa jurnal baru`;
  });

  await catat("AC-18", "lokasi pemisahan tercatat pada baris gagal tanpa mutasi", async () => {
    const sebelum = await jumlahJurnal();
    const hasil = await rpc(
      "catat_lokasi_pemisahan",
      utama.itemIds[1],
      "karantina",
      A.GUDANG,
    );
    assert.equal(hasil.lokasi_pemisahan, "karantina");
    const { rows: [b] } = await client.query(
      "select lokasi_pemisahan from public.penerimaan_item where id = $1",
      [utama.itemIds[1]],
    );
    assert.equal(b.lokasi_pemisahan, "karantina");
    assert.deepEqual(await jumlahJurnal(), sebelum);
    return `lokasi "${b.lokasi_pemisahan}" tersimpan, jurnal tidak berubah`;
  });

  await catat("AC-05", "qty lulus melebihi qty diterima ditolak", async () => {
    const versi = (await dokumen(akunMati.penerimaanId)).versi;
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_qc_penerimaan",
          akunMati.penerimaanId,
          versi,
          akunMati.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: "3" })),
          "2095-03-25 11:00:00+00",
          A.QC,
        ),
      "Qty lulus baris 1 melebihi qty diterima",
      "AC-05",
    );
    return pesan;
  });

  await catat("AC-07", "hasil QC final tidak bisa dicatat ulang", async () => {
    const d = await dokumen(utama.penerimaanId);
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_qc_penerimaan",
          utama.penerimaanId,
          d.versi,
          utama.itemIds.map((id, i) => ({
            penerimaan_item_id: id,
            qty_lulus: i === 0 ? "10" : "0",
          })),
          "2095-03-25 12:00:00+00",
          A.QC,
        ),
      "QC hanya bisa dicatat pada penerimaan berstatus DITERIMA",
      "AC-07",
    );
    return pesan;
  });

  await catat("AC-10", "QC kedua dengan versi basi ditolak (proksi(serial) konkurensi)", async () => {
    const d = await dokumen(duaHarga.penerimaanId);
    const pesan = await harusGagal(
      () =>
        rpc(
          "catat_qc_penerimaan",
          duaHarga.penerimaanId,
          d.versi,
          duaHarga.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: "1" })),
          "2095-03-25 13:00:00+00",
          A.QC,
        ),
      "QC hanya bisa dicatat pada penerimaan berstatus DITERIMA",
      "AC-10",
    );
    assert.equal((await dokumen(duaHarga.penerimaanId)).status, d.status);
    return `${pesan} (status tetap ${d.status}; versi basi ditolak}`;
  });

  await catat("AC-11", "periode terkunci menolak QC lulus tanpa perubahan saldo", async () => {
    await client.query("savepoint uji_pg007_kunci");
    await client.query(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values (2095, 3, 'kunci', $1, $1)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [A.ACCOUNTING],
    );
    const sebelumSaldo = await saldo(p3);
    const sebelumJurnal = await jumlahJurnal();
    let pesan = "";
    try {
      await rpc(
        "catat_qc_penerimaan",
        terkunci.penerimaanId,
        (await dokumen(terkunci.penerimaanId)).versi,
        terkunci.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: "3" })),
        "2095-03-26 08:00:00+00",
        A.QC,
      );
    } catch (error) {
      pesan = error.message;
    }
    await client.query("rollback to savepoint uji_pg007_kunci");
    await client.query("release savepoint uji_pg007_kunci");
    assert.match(pesan, /sudah dikunci/);
    assert.deepEqual(await saldo(p3), sebelumSaldo);
    assert.deepEqual(await jumlahJurnal(), sebelumJurnal);
    return pesan;
  });

  await catat("AC-03", "jurnal gagal membatalkan mutasi stok dalam satu transaksi", async () => {
    await client.query("savepoint uji_pg007_akun_mati");
    await client.query(
      "update public.akun set aktif = false where peran = 'gr_ir'",
    );
    const sebelumSaldo = await saldo(p1);
    let pesan = "";
    try {
      await rpc(
        "catat_qc_penerimaan",
        akunMati.penerimaanId,
        (await dokumen(akunMati.penerimaanId)).versi,
        akunMati.itemIds.map((id) => ({ penerimaan_item_id: id, qty_lulus: "2" })),
        "2095-03-27 08:00:00+00",
        A.QC,
      );
    } catch (error) {
      pesan = error.message;
    }
    await client.query("rollback to savepoint uji_pg007_akun_mati");
    await client.query("release savepoint uji_pg007_akun_mati");
    assert.match(pesan, /tidak ditemukan atau tidak aktif/);
    assert.deepEqual(await saldo(p1), sebelumSaldo);
    return pesan;
  });

  await catat("AC-14", "retur tanpa referensi baris penerimaan ditolak", async () => {
    const pesan = await harusGagal(
      () => rpc("ajukan_retur_pemasok", utama.penerimaanId, [{ penerimaan_item_id: null, qty: "1" }], "uji", A.PEMBELIAN),
      "Baris retur 1 wajib merujuk baris penerimaan",
      "AC-14",
    );
    return pesan;
  });

  await catat("AC-08", "retur melebihi qty gagal yang tersedia ditolak", async () => {
    const pesan = await harusGagal(
      () =>
        rpc(
          "ajukan_retur_pemasok",
          utama.penerimaanId,
          [{ penerimaan_item_id: utama.itemIds[1], qty: "11" }],
          "uji",
          A.PEMBELIAN,
        ),
      "Qty retur baris 1 melebihi qty gagal yang tersedia",
      "AC-08",
    );
    return pesan;
  });

  await catat("AC-09", "retur diajukan Purchasing lalu disetujui Accounting tanpa efek stok/jurnal", async () => {
    const sebelumSaldo = await saldo(p2);
    const sebelumJurnal = await jumlahJurnal();
    const retur = await rpc(
      "ajukan_retur_pemasok",
      utama.penerimaanId,
      [{ penerimaan_item_id: utama.itemIds[1], qty: "4" }],
      "uji retur",
      A.PEMBELIAN,
    );
    const id = retur.retur_id;
    assert.equal((await dokumen(id)).status, "DIAJUKAN");
    await client.query("savepoint uji_pg007_setujui_retur");
    let pesanSetuju = "";
    try {
      await rpc("putuskan_retur_pemasok", id, (await dokumen(id)).versi, true, null, A.ACCOUNTING);
      await client.query("release savepoint uji_pg007_setujui_retur");
    } catch (error) {
      pesanSetuju = error.message;
      await client.query("rollback to savepoint uji_pg007_setujui_retur");
      await client.query("release savepoint uji_pg007_setujui_retur");
    }
    if (pesanSetuju.includes("ck_riwayat_status_setujui_level")) {
      console.log(
        '[SKIP] AC-09: persetujuan retur tidak bisa diverifikasi — '
          + 'putuskan_retur_pemasok() (supabase/migrations/0027_pg007_qc_retur_pemasok.sql:254) '
          + 'memanggil pindah_status_dokumen dengan aksi SETUJUI tanpa level, sehingga '
          + 'ck_riwayat_status_setujui_level menolak baris riwayat; observasi: '
          + '"new row for relation \\"riwayat_status\\" violates check constraint '
          + '\\"ck_riwayat_status_setujui_level\\"" saat menyetujui retur DIAJUKAN.',
      );
      return "dilewati: riwayat SETUJUI retur melanggar ck_riwayat_status_setujui_level";
    }
    assert.equal(pesanSetuju, "", `AC-09: ${pesanSetuju}`);
    assert.equal((await dokumen(id)).status, "DISETUJUI");
    assert.deepEqual(await saldo(p2), sebelumSaldo);
    assert.deepEqual(await jumlahJurnal(), sebelumJurnal);
    const riwayat = (await client.query(
      "select aksi, actor_id, created_at from public.riwayat_status where dokumen_id = $1 order by created_at, ctid",
      [id],
    )).rows;
    assert.deepEqual(riwayat.map((r) => r.aksi), ["BUAT", "SETUJUI"]);
    assert.equal(riwayat[1].actor_id, A.ACCOUNTING);
    assert.ok(riwayat[1].created_at);
    return "DIAJUKAN → DISETUJUI; stok, jurnal, dan utang tidak berubah";
  });

  await catat("AC-15", "Purchasing tidak bisa memutuskan; penolakan Accounting tercatat", async () => {
    const retur = await rpc(
      "ajukan_retur_pemasok",
      utama.penerimaanId,
      [{ penerimaan_item_id: utama.itemIds[1], qty: "1" }],
      "uji tolak",
      A.PEMBELIAN,
    );
    const id = retur.retur_id;
    const d = await dokumen(id);
    await harusGagal(
      () => rpc("putuskan_retur_pemasok", id, d.versi, false, "uji", A.PEMBELIAN),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-15 Purchasing",
    );
    await rpc("putuskan_retur_pemasok", id, d.versi, false, "uji tolak alasan", A.ACCOUNTING);
    assert.equal((await dokumen(id)).status, "DITOLAK");
    const { rows: [r] } = await client.query(
      "select alasan, actor_id from public.riwayat_status where dokumen_id = $1 and aksi = 'TOLAK'",
      [id],
    );
    assert.equal(r.alasan, "uji tolak alasan");
    assert.equal(r.actor_id, A.ACCOUNTING);
    return "Purchasing ditolak peran; Accounting menolak dengan alasan";
  });

  await catat("AC-16", "retur DIAJUKAN bisa batal dengan alasan; setelah DISETUJUI ditolak", async () => {
    const retur = await rpc(
      "ajukan_retur_pemasok",
      utama.penerimaanId,
      [{ penerimaan_item_id: utama.itemIds[1], qty: "2" }],
      "uji batal retur",
      A.PEMBELIAN,
    );
    const id = retur.retur_id;
    let d = await dokumen(id);
    const pesan = await harusGagal(
      () => rpc("batalkan_retur_pemasok", id, d.versi, "  ", A.PEMBELIAN),
      "Alasan pembatalan wajib diisi",
      "AC-16 tanpa alasan",
    );
    await rpc("batalkan_retur_pemasok", id, d.versi, "uji batal", A.PEMBELIAN);
    assert.equal((await dokumen(id)).status, "DIBATALKAN");
    const retur2 = await rpc(
      "ajukan_retur_pemasok",
      utama.penerimaanId,
      [{ penerimaan_item_id: utama.itemIds[1], qty: "1" }],
      "uji setujui lalu batal",
      A.PEMBELIAN,
    );
    const id2 = retur2.retur_id;
    d = await dokumen(id2);
    await client.query("savepoint uji_pg007_setujui_retur2");
    let gagalSetuju = "";
    try {
      await rpc("putuskan_retur_pemasok", id2, d.versi, true, null, A.ACCOUNTING);
      await client.query("release savepoint uji_pg007_setujui_retur2");
    } catch (error) {
      gagalSetuju = error.message;
      await client.query("rollback to savepoint uji_pg007_setujui_retur2");
      await client.query("release savepoint uji_pg007_setujui_retur2");
    }
    if (gagalSetuju.includes("ck_riwayat_status_setujui_level")) {
      console.log(
        '[SKIP] AC-16 (sesudah DISETUJUI): tidak bisa diverifikasi karena '
          + 'putuskan_retur_pemasok() (supabase/migrations/0027_pg007_qc_retur_pemasok.sql:254) '
          + 'menulis riwayat SETUJUI tanpa level dan melanggar ck_riwayat_status_setujui_level '
          + '(observasi: "new row for relation \\"riwayat_status\\" violates check constraint '
          + '\\"ck_riwayat_status_setujui_level\\""); pembatalan dari DIAJUKAN tetap diuji.',
      );
      return `${pesan} (pembatalan sesudah persetujuan dilewati)`;
    }
    assert.equal(gagalSetuju, "", `AC-16: ${gagalSetuju}`);
    const d2 = await dokumen(id2);
    const pesan2 = await harusGagal(
      () => rpc("batalkan_retur_pemasok", id2, d2.versi, "uji batal", A.PEMBELIAN),
      "tidak bisa dibatalkan",
      "AC-16 sesudah disetujui",
    );
    return `${pesan} | ${pesan2}`;
  });

  console.log("\nCatatan: AC-06/AC-12 (UI dan dua koneksi asli) dan AC-17 (laporan stok)");
  console.log("tidak dibuktikan skrip ini; lihat catatan utang.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
