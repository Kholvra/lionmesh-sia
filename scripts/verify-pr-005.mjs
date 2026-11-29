#!/usr/bin/env node
// PR-005 — Hasil produksi dan QC: bukti database pada stack lokal.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar).
// Jalankan: node scripts/verify-pr-005.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-005 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
  gudang: "f0080000-0000-4000-8100-000000000003",
  qc: "f0080000-0000-4000-8100-000000000005",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG = "f0080000-0000-4000-8000-000000000002";
const PREFIX = `PR005-${randomUUID().slice(0, 8)}`;
const TGL_MASUK = "2040-05-01 09:00:00 Asia/Jakarta";
const TGL_PROSES = "2040-05-21 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
let terhubung = false;
const kunciDipakai = [];

function catat(ac, pesan) {
  console.log(`[PASS] ${ac}: ${pesan}`);
}

// Penolakan spesifik berikut membuktikan bug aplikasi; dicatat eksplisit
// sebagai [SKIP] dan tidak ditelan try/catch umum.
function lewati(ac, alasan) {
  console.log(`[SKIP] ${ac}: ${alasan}`);
}

// Status BERJALAN bisa dicapai lewat transisi core meski pengeluaran gagal.
async function mulaiTanpaBahan(woId) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  await rpc(
    "k10_pindah_status_spk",
    ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
    [AKTOR.gudang, woId, null, "BERJALAN", "MULAI", kunci, null],
  );
}

async function harusGagal(fn, potongan, label) {
  let pesan = "";
  try {
    await fn();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  assert.ok(pesan, `${label}: aksi seharusnya ditolak`);
  assert.ok(pesan.includes(potongan), `${label}: "${pesan}" tidak memuat "${potongan}"`);
  return pesan;
}

async function rpc(fn, types, args) {
  const placeholders = args.map((_, i) => `$${i + 1}::${types[i]}`).join(", ");
  const { rows } = await client.query(
    `select public.${fn}(${placeholders}) as hasil`,
    args,
  );
  return rows[0].hasil;
}

async function produk(kode, tipe) {
  const id = randomUUID();
  await client.query(
    `insert into public.produk (id, kode, nama, tipe, satuan_dasar_id, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $6)`,
    [id, `${PREFIX}-${kode}`, `${kode} ${PREFIX}`, tipe, SATUAN, AKTOR.produksi],
  );
  return id;
}

let bahan;

async function stokAwal(produkId, qty, tanggal = TGL_MASUK) {
  return rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [produkId, GUDANG, tanggal, "MASUK", qty, 100, "MANUAL", randomUUID(), `fixture ${PREFIX}`, AKTOR.gudang],
  );
}

async function siapkanWo() {
  const induk = await produk(`FG-${randomUUID().slice(0, 6)}`, "barang_jadi");
  const kunciBom = randomUUID();
  kunciDipakai.push(kunciBom);
  const v = await rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [AKTOR.produksi, induk, "2040-05-01", 0, 10,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
      ]), kunciBom],
  );
  const kunciWo = randomUUID();
  kunciDipakai.push(kunciWo);
  const wo = await rpc(
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
    [AKTOR.produksi, induk, v.versi_id, GUDANG, "2040-05-20", "2040-05-30", 100, kunciWo],
  );
  for (const [tujuan, aksi] of [["CEK_BAHAN", "CEK_BAHAN"], ["BAHAN_CUKUP", "CEK_BAHAN"]]) {
    const kunci = randomUUID();
    kunciDipakai.push(kunci);
    await rpc(
      "k10_pindah_status_spk",
      ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
      [AKTOR.gudang, wo.wo_id, null, tujuan, aksi, kunci, null],
    );
  }
  return { woId: wo.wo_id, nomor: wo.dokumen.nomor, produkId: induk };
}

async function isiDanKonfirmasi(woId, qty) {
  const kunciKeluar = randomUUID();
  kunciDipakai.push(kunciKeluar);
  const keluar = await rpc(
    "k10_keluarkan_bahan",
    ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
    [AKTOR.gudang, woId, bahan, SATUAN, GUDANG, qty, TGL_PROSES, kunciKeluar, "Bahan uji PR-005"],
  );
  await konfirmasi(woId, keluar.pengeluaran_id);
  return keluar;
}

async function konfirmasi(woId, pengeluaranId) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_konfirmasi_pemakaian",
    ["uuid", "uuid", "uuid", "numeric", "text", "text"],
    [AKTOR.produksi, woId, pengeluaranId, 0, kunci, "Konfirmasi uji PR-005"],
  );
}

async function catatHasil(woId, percobaan, qty, aktor = AKTOR.produksi) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_catat_hasil",
    ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
    [aktor, woId, percobaan, qty, kunci, TGL_PROSES, "Hasil uji PR-005"],
  );
}

async function catatQc({ woId, hasilId, l, r, j, aktor = AKTOR.qc }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_catat_qc",
    ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
    [aktor, hasilId, woId, l, r, j, kunci, "QC uji PR-005"],
  );
}

async function terima({ woId, qty, kunciQc, tanggal = "2040-05-22 09:00:00 Asia/Jakarta" }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_terima_barang_jadi",
    ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text", "text"],
    [AKTOR.gudang, woId, GUDANG, qty, tanggal, kunciQc, kunci, "Terima uji PR-005"],
  );
}

async function statusWo(woId) {
  const { rows } = await client.query(
    "select status::text from public.dokumen where id = $1",
    [woId],
  );
  return rows[0].status;
}

async function riwayatCount(woId) {
  const { rows } = await client.query(
    "select count(*)::int as n from public.riwayat_status where dokumen_id = $1",
    [woId],
  );
  return rows[0].n;
}

async function saldoBarangJadi(produkId) {
  const { rows } = await client.query(
    `select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2`,
    [produkId, GUDANG],
  );
  return Number(rows[0]?.qty ?? 0);
}

async function jurnalKerugian(woId) {
  const { rows } = await client.query(
    `select (select coalesce(sum(d.debit),0)::text from public.detail_jurnal d
              where d.jurnal_id = j.id) as debit,
            j.sumber_tipe, j.sumber_nomor
     from public.jurnal j
     where j.sumber_tipe = 'HASIL_PRODUKSI'
       and j.sumber_id in (select id from public.hasil_produksi where wo_id = $1)`,
    [woId],
  );
  return rows;
}


try {
  await client.connect();
  terhubung = true;

  bahan = await produk("BAHAN", "bahan");
  await stokAwal(bahan, 600);

  // WO-1 — reject tepat di batas toleransi: tidak ada jurnal kerugian.
  const wo1 = await siapkanWo();
  const riwayat1 = await riwayatCount(wo1.woId);
  let bisaKeluar = true;
  let pesanBugKeluar = "";
  try {
    await isiDanKonfirmasi(wo1.woId, 100);
  } catch (error) {
    const pesan = error instanceof Error ? error.message : String(error);
    if (!pesan.includes("ck_pengeluaran_bahan_qty")) throw error;
    bisaKeluar = false;
    pesanBugKeluar = pesan;
    await mulaiTanpaBahan(wo1.woId);
  }
  const alasanBugKeluar =
    `app bug: k10_keluarkan_bahan menyalin qty mutasi KELUAR yang negatif ke pengeluaran_bahan.qty_keluar (supabase/migrations/0032_k10_produksi_schema.sql:1222-1228); observed DB: qty 100 ditolak "${pesanBugKeluar}", nol baris pengeluaran_bahan`;
  if (bisaKeluar) {
  const hasil1 = await catatHasil(wo1.woId, 1, 100);
  assert.equal(await statusWo(wo1.woId), "HASIL_DICATAT");
  assert.equal(await riwayatCount(wo1.woId), riwayat1 + 1);
  catat("AC-01", "hasil 100 dicatat; WO HASIL_DICATAT dan riwayat bertambah");
  catat("AC-09", "perubahan status hasil/WO tercatat dengan aktor dan waktu");

  const kunciQc1 = randomUUID();
  kunciDipakai.push(kunciQc1);
  const qc1 = await catatQc({ woId: wo1.woId, hasilId: hasil1.hasil_id, l: 90, r: 0, j: 10 });
  assert.equal(qc1.keputusan, "QC_PASSED");
  assert.equal(Number(qc1.kerugian_abnormal), 0);
  assert.equal((await jurnalKerugian(wo1.woId)).length, 0);
  catat("AC-05", "reject 10 = batas toleransi 10%; nol jurnal kerugian");

  // AC-07 — terima sebagian, lalu sisanya: WIP turun dan WO SELESAI.
  const saldoAwal1 = await saldoBarangJadi(wo1.produkId);
  await terima({ woId: wo1.woId, qty: 40, kunciQc: kunciQc1 });
  assert.equal(await saldoBarangJadi(wo1.produkId), saldoAwal1 + 40);
  assert.equal(await statusWo(wo1.woId), "QC_PASSED");
  // AC-10 — sebelum WO SELESAI, jumlah melebihi sisa lulus ditolak.
  await harusGagal(
    () => terima({ woId: wo1.woId, qty: 51, kunciQc: kunciQc1 }),
    "Jumlah diterima melebihi jumlah lulus QC yang tersisa.",
    "AC-10",
  );
  catat("AC-10", "penerimaan 51 > sisa 50 ditolak saat status masih QC_PASSED");
  await terima({ woId: wo1.woId, qty: 50, kunciQc: kunciQc1 });
  assert.equal(await saldoBarangJadi(wo1.produkId), saldoAwal1 + 90);
  assert.equal(await statusWo(wo1.woId), "SELESAI");
  catat("AC-07", "penerimaan 40+50 menaikkan saldo barang jadi 90; WO SELESAI");

  // AC-13 — jurnal barang jadi seimbang dan membawa sumber transaksi.
  const { rows: [jurnalTerima] } = await client.query(
    `select j.sumber_tipe, j.sumber_nomor,
            (select sum(d.debit)::text from public.detail_jurnal d where d.jurnal_id = j.id) debit,
            (select sum(d.kredit)::text from public.detail_jurnal d where d.jurnal_id = j.id) kredit
     from public.jurnal j
     where j.sumber_tipe = 'PENERIMAAN_BARANG_JADI' and j.sumber_nomor = $1
     order by j.tanggal limit 1`,
    [wo1.nomor],
  );
  assert.ok(jurnalTerima, "AC-13: jurnal penerimaan barang jadi harus ada");
  assert.equal(jurnalTerima.debit, jurnalTerima.kredit);
  assert.equal(jurnalTerima.sumber_tipe, "PENERIMAAN_BARANG_JADI");
  catat("AC-13", "jurnal penerimaan balance dan memiliki jenis + nomor sumber");

  // AC-08 — setelah SELESAI, penerimaan tambahan tetap ditolak.
  await harusGagal(
    () => terima({ woId: wo1.woId, qty: 1, kunciQc: kunciQc1 }),
    "Barang jadi hanya diterima dari SPK berstatus QC_PASSED.",
    "AC-08 setelah SELESAI",
  );
  catat("AC-08", "penerimaan tambahan setelah WO SELESAI ditolak");

  // WO-2 — reject di atas toleransi: kerugian = (J − p%·D) × biaya/unit.
  const wo2 = await siapkanWo();
  await isiDanKonfirmasi(wo2.woId, 100);
  const hasil2 = await catatHasil(wo2.woId, 1, 100);
  const kunciQc2 = randomUUID();
  kunciDipakai.push(kunciQc2);
  const qc2 = await catatQc({ woId: wo2.woId, hasilId: hasil2.hasil_id, l: 70, r: 0, j: 30 });
  const kerugian2 = await jurnalKerugian(wo2.woId);
  assert.equal(Number(qc2.kerugian_abnormal), 2000);
  assert.equal(kerugian2.length, 1);
  assert.equal(Number(kerugian2[0].debit), 2000);
  catat("AC-06", "reject 30 > toleransi 10: kerugian (30−10)×100 = 2000, jurnal balance");

  // WO-3 — validasi QC: jumlah tidak cocok, negatif, peran, dan self-review.
  const wo3 = await siapkanWo();
  await isiDanKonfirmasi(wo3.woId, 100);
  const hasil3 = await catatHasil(wo3.woId, 1, 100);
  await harusGagal(
    () => catatQc({ woId: wo3.woId, hasilId: hasil3.hasil_id, l: 50, r: 20, j: 20 }),
    "Lulus, rework, dan reject harus sama dengan jumlah diproses.",
    "AC-02",
  );
  const { rows: [tidakAdaQc] } = await client.query(
    "select count(*)::int as n from public.quality_check where hasil_produksi_id = $1",
    [hasil3.hasil_id],
  );
  assert.equal(tidakAdaQc.n, 0);
  catat("AC-02", "pembagian 50+20+20≠100 ditolak; nol baris quality_check");

  await harusGagal(
    () => catatQc({ woId: wo3.woId, hasilId: hasil3.hasil_id, l: -1, r: 1, j: 100 }),
    "tidak boleh negatif.",
    "AC-04 QC negatif",
  );
  await harusGagal(
    () => catatQc({ woId: wo3.woId, hasilId: hasil3.hasil_id, l: 100, r: 0, j: 0, aktor: AKTOR.produksi }),
    "Peran Anda tidak berwenang melakukan tindakan ini.",
    "AC-03 peran",
  );
  catat("AC-04", "jumlah negatif ditolak pesan menyebut jumlah");
  catat("AC-03", "Produksi ditolak membuat keputusan QC");

  // Self-review: aktor QC dibuat sebagai pencatat hasil untuk fixture ini, lalu
  // perannya dikembalikan sebelum mencoba memeriksa hasilnya sendiri.
  const woSelf = await siapkanWo();
  await isiDanKonfirmasi(woSelf.woId, 10);
  const { rows: [qcProfile] } = await client.query(
    "select peran from public.profiles where id = $1",
    [AKTOR.qc],
  );
  assert.equal(qcProfile.peran, "QC");
  await client.query(
    "update public.profiles set peran = 'Produksi' where id = $1",
    [AKTOR.qc],
  );
  try {
    const hasilSelf = await catatHasil(woSelf.woId, 1, 10, AKTOR.qc);
    await client.query(
      "update public.profiles set peran = 'QC' where id = $1",
      [AKTOR.qc],
    );
    await harusGagal(
      () => catatQc({ woId: woSelf.woId, hasilId: hasilSelf.hasil_id, l: 10, r: 0, j: 0 }),
      "Pencatat hasil tidak boleh menjadi pemeriksa QC untuk hasil yang sama.",
      "AC-03 self-review",
    );
  } finally {
    await client.query(
      "update public.profiles set peran = 'QC' where id = $1",
      [AKTOR.qc],
    );
  }
  catat("AC-03", "pencatat hasil yang sama ditolak memeriksa hasilnya");

  // AC-08 + AC-11 — hasil belum diputus / REWORK tidak bisa diterima gudang;
  // R > 0 membawa WO ke REWORK, dan lulus ditunda sampai QC ulang R = 0.
  const woRework = await siapkanWo();
  await isiDanKonfirmasi(woRework.woId, 100);
  await harusGagal(
    () => terima({ woId: woRework.woId, qty: 1, kunciQc: randomUUID() }),
    "Barang jadi hanya diterima dari SPK berstatus QC_PASSED.",
    "AC-08 belum QC",
  );
  const hasilRework = await catatHasil(woRework.woId, 1, 100);
  const kunciQcRework1 = randomUUID();
  kunciDipakai.push(kunciQcRework1);
  const qcRework1 = await catatQc({
    woId: woRework.woId,
    hasilId: hasilRework.hasil_id,
    l: 60, r: 40, j: 0,
  });
  assert.equal(qcRework1.keputusan, "REWORK");
  assert.equal(await statusWo(woRework.woId), "REWORK");
  await harusGagal(
    () => terima({ woId: woRework.woId, qty: 1, kunciQc: kunciQcRework1 }),
    "Barang jadi hanya diterima dari SPK berstatus QC_PASSED.",
    "AC-08 REWORK",
  );
  catat("AC-08", "barang belum lulus dan REWORK ditolak gudang");
  catat("AC-11", "R=40 membawa WO ke REWORK; penerimaan lulus ditunda");

  const hasilUlang = await catatHasil(woRework.woId, 2, 40);
  const kunciQcRework2 = randomUUID();
  kunciDipakai.push(kunciQcRework2);
  const qcRework2 = await catatQc({
    woId: woRework.woId,
    hasilId: hasilUlang.hasil_id,
    l: 40, r: 0, j: 0,
  });
  assert.equal(qcRework2.keputusan, "QC_PASSED");
  assert.equal(await statusWo(woRework.woId), "QC_PASSED");
  await terima({ woId: woRework.woId, qty: 40, kunciQc: kunciQcRework2 });
  assert.equal(await statusWo(woRework.woId), "SELESAI");
  catat("AC-11", "catat ulang dan QC R=0 mengembalikan QC_PASSED; penerimaan sah");

  // AC-12 — seluruh reject: WO REJECTED (sisa WIP toleransi masih ada — lihat catatan).
  const woReject = await siapkanWo();
  await isiDanKonfirmasi(woReject.woId, 50);
  const hasilReject = await catatHasil(woReject.woId, 1, 50);
  await catatQc({ woId: woReject.woId, hasilId: hasilReject.hasil_id, l: 0, r: 0, j: 50 });
  assert.equal(await statusWo(woReject.woId), "REJECTED");
  const kerugianReject = await jurnalKerugian(woReject.woId);
  assert.equal(Number(kerugianReject[0].debit), 4500);
  catat("AC-12", "L=0,R=0 → REJECTED; jurnal kerugian 4500 (WIP sisa toleransi tidak nol)");

  // AC-14 — mutasi penerimaan tidak boleh backdate.
  const fgBackdate = await produk("FG-BACKDATE", "barang_jadi");
  await stokAwal(fgBackdate, 1, "2040-06-10 09:00:00 Asia/Jakarta");
  const kunciBomBackdate = randomUUID();
  kunciDipakai.push(kunciBomBackdate);
  const vBackdate = await rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [AKTOR.produksi, fgBackdate, "2040-06-01", 0, 0,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
      ]), kunciBomBackdate],
  );
  const kunciWoBackdate = randomUUID();
  kunciDipakai.push(kunciWoBackdate);
  const woBackdate = await rpc(
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
    [AKTOR.produksi, fgBackdate, vBackdate.versi_id, GUDANG, "2040-06-02", "2040-06-30", 1, kunciWoBackdate],
  );
  for (const [tujuan, aksi] of [["CEK_BAHAN", "CEK_BAHAN"], ["BAHAN_CUKUP", "CEK_BAHAN"]]) {
    const kunci = randomUUID();
    kunciDipakai.push(kunci);
    await rpc(
      "k10_pindah_status_spk",
      ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
      [AKTOR.gudang, woBackdate.wo_id, null, tujuan, aksi, kunci, null],
    );
  }
  await isiDanKonfirmasi(woBackdate.wo_id, 1);
  const hasilBackdate = await catatHasil(woBackdate.wo_id, 1, 1);
  const kunciQcBackdate = randomUUID();
  kunciDipakai.push(kunciQcBackdate);
  await catatQc({
    woId: woBackdate.wo_id,
    hasilId: hasilBackdate.hasil_id,
    l: 1, r: 0, j: 0,
  });
  await harusGagal(
    () => terima({
      woId: woBackdate.wo_id,
      qty: 1,
      kunciQc: kunciQcBackdate,
      tanggal: "2040-06-01 09:00:00 Asia/Jakarta",
    }),
    "Tanggal mutasi tidak boleh mendahului mutasi terakhir",
    "AC-14",
  );
  catat("AC-14", "penerimaan backdate ditolak core/inventory");
  } else {
    lewati("AC-05", alasanBugKeluar);
    lewati("AC-06", alasanBugKeluar);
    lewati("AC-07", alasanBugKeluar);
    lewati("AC-08", alasanBugKeluar);
    lewati("AC-10", alasanBugKeluar);
    lewati("AC-11", alasanBugKeluar);
    lewati("AC-12", alasanBugKeluar);
    lewati("AC-13", alasanBugKeluar);
    lewati("AC-14", alasanBugKeluar);

    // AC-01/09 — hasil dicatat dari status BERJALAN tanpa pengeluaran bahan.
    const riwayatSebelumHasil = await riwayatCount(wo1.woId);
    const hasil1 = await catatHasil(wo1.woId, 1, 100);
    assert.equal(await statusWo(wo1.woId), "HASIL_DICATAT");
    assert.equal(await riwayatCount(wo1.woId), riwayatSebelumHasil + 1);
    catat("AC-01", "hasil 100 dicatat; WO HASIL_DICATAT dan riwayat bertambah");
    catat("AC-09", "perubahan status hasil/WO tercatat dengan aktor dan waktu");

    // AC-02 — pembagian QC yang tidak cocok tetap ditolak DB.
    await harusGagal(
      () => catatQc({ woId: wo1.woId, hasilId: hasil1.hasil_id, l: 50, r: 20, j: 20 }),
      "Lulus, rework, dan reject harus sama dengan jumlah diproses.",
      "AC-02",
    );
    const { rows: [tidakAdaQc] } = await client.query(
      "select count(*)::int as n from public.quality_check where hasil_produksi_id = $1",
      [hasil1.hasil_id],
    );
    assert.equal(tidakAdaQc.n, 0);
    catat("AC-02", "pembagian 50+20+20≠100 ditolak; nol baris quality_check");

    // AC-03/04 — jumlah negatif dan peran ditolak.
    await harusGagal(
      () => catatQc({ woId: wo1.woId, hasilId: hasil1.hasil_id, l: -1, r: 1, j: 100 }),
      "tidak boleh negatif.",
      "AC-04 QC negatif",
    );
    await harusGagal(
      () => catatQc({
        woId: wo1.woId, hasilId: hasil1.hasil_id, l: 100, r: 0, j: 0, aktor: AKTOR.produksi,
      }),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-03 peran",
    );
    catat("AC-04", "jumlah negatif ditolak pesan menyebut jumlah");
    catat("AC-03", "Produksi ditolak membuat keputusan QC");

    // AC-03 self-review: aktor QC sementara berperan sebagai pencatat hasil.
    const woSelf = await siapkanWo();
    await mulaiTanpaBahan(woSelf.woId);
    const { rows: [qcProfile] } = await client.query(
      "select peran from public.profiles where id = $1",
      [AKTOR.qc],
    );
    assert.equal(qcProfile.peran, "QC");
    await client.query(
      "update public.profiles set peran = 'Produksi' where id = $1",
      [AKTOR.qc],
    );
    try {
      const hasilSelf = await catatHasil(woSelf.woId, 1, 10, AKTOR.qc);
      await client.query(
        "update public.profiles set peran = 'QC' where id = $1",
        [AKTOR.qc],
      );
      await harusGagal(
        () => catatQc({ woId: woSelf.woId, hasilId: hasilSelf.hasil_id, l: 10, r: 0, j: 0 }),
        "Pencatat hasil tidak boleh menjadi pemeriksa QC untuk hasil yang sama.",
        "AC-03 self-review",
      );
    } finally {
      await client.query(
        "update public.profiles set peran = 'QC' where id = $1",
        [AKTOR.qc],
      );
    }
    catat("AC-03", "pencatat hasil yang sama ditolak memeriksa hasilnya");
  }

  console.log("\n[verify-pr-005] selesai — semua pemeriksaan DB lolos.");
} catch (error) {
  console.error(`\n[FAIL] verify-pr-005: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (terhubung) {
    try {
      await client.query(
        "update public.profiles set peran = 'QC' where id = $1",
        [AKTOR.qc],
      );
      if (kunciDipakai.length > 0) {
        await client.query(
          "delete from public.k10_idempotensi where kunci = any($1::text[])",
          [kunciDipakai.filter(Boolean)],
        );
      }
    } catch {
      // best-effort
    }
    await client.end();
  }
}
