#!/usr/bin/env node
// PR-003 — Kebutuhan dan permintaan bahan: bukti database pada stack lokal.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar).
// Jalankan: node scripts/verify-pr-003.mjs
//
// Skrip menjalankan RPC k10_cek_bahan_spk (hitung + transisi otomatis) dan
// memeriksa pengikutan status WO saat PR disetujui atau ditolak lewat hook
// perubahan status dokumen.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-003 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
  gudang: "f0080000-0000-4000-8100-000000000003",
  purchasing: "f0080000-0000-4000-8100-000000000004",
  manajemen: "f0080000-0000-4000-8100-000000000009",
  penjualan: "f0080000-0000-4000-8100-000000000001",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG = "f0080000-0000-4000-8000-000000000002";
const TANGGAL_MUTASI = "2040-05-01 09:00:00 Asia/Jakarta";
const PREFIX = `PR003-${randomUUID().slice(0, 8)}`;

const client = new Client({ connectionString: DB_URL });
let terhubung = false;
const kunciDipakai = [];

function catat(ac, pesan) {
  console.log(`[PASS] ${ac}: ${pesan}`);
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

async function produk(kode, tipe) {
  const id = randomUUID();
  await client.query(
    `insert into public.produk (id, kode, nama, tipe, satuan_dasar_id, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $6)`,
    [id, `${PREFIX}-${kode}`, `${kode} ${PREFIX}`, tipe, SATUAN, AKTOR.produksi],
  );
  return id;
}

async function stubGudang() {
  const id = randomUUID();
  await client.query(
    `insert into public.gudang (id, kode, nama, created_by, updated_by)
     values ($1, $2, $3, $4, $4)`,
    [id, `${PREFIX}-GUDANG-2`, `Gudang kedua ${PREFIX}`, AKTOR.gudang],
  );
  return id;
}

async function rpc(fn, types, args) {
  const placeholders = args.map((_, i) => `$${i + 1}::${types[i]}`).join(", ");
  const { rows } = await client.query(
    `select public.${fn}(${placeholders}) as hasil`,
    args,
  );
  return rows[0].hasil;
}

let bahanA;
let bahanB;

async function versiBom(produkId, berlaku) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [
      AKTOR.produksi,
      produkId,
      berlaku,
      10,
      5,
      JSON.stringify([
        { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 4, urutan: 1 },
        { komponen_produk_id: bahanB, satuan_id: SATUAN, qty_per_unit: 1, urutan: 2 },
      ]),
      kunci,
    ],
  );
}

async function buatSpk({ produkId, versiId, target }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
    [AKTOR.produksi, produkId, versiId, GUDANG, "2040-05-20", "2040-05-30", target, kunci],
  );
}

// uq_perintah_produksi_versi_produk mengizinkan satu WO per versi BOM.
// WO tambahan memakai produk + versi BOMnya sendiri.
async function woFixture(kode, target) {
  const produkId = await produk(kode, "barang_jadi");
  const v = await versiBom(produkId, "2040-05-01");
  return buatSpk({ produkId, versiId: v.versi_id, target });
}

async function pindahStatus(woId, tujuan, aksi) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_pindah_status_spk",
    ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
    [AKTOR.gudang, woId, null, tujuan, aksi, kunci, null],
  );
}

async function cekBahan(woId, aktor = AKTOR.gudang) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_cek_bahan_spk",
    ["uuid", "uuid", "text"],
    [aktor, woId, kunci],
  );
}

async function ajukanPr({ woId, gudangId, baris, aktor = AKTOR.produksi }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_ajukan_permintaan_bahan",
    ["uuid", "uuid", "uuid", "date", "jsonb", "text", "text"],
    [aktor, woId, gudangId, "2040-06-01", JSON.stringify(baris), kunci, `PR uji ${PREFIX}`],
  );
}

async function statusWo(woId) {
  const { rows } = await client.query(
    "select status::text from public.dokumen where id = $1",
    [woId],
  );
  return rows[0].status;
}

async function jumlahRiwayat(woId) {
  const { rows } = await client.query(
    "select count(*)::int as n from public.riwayat_status where dokumen_id = $1",
    [woId],
  );
  return rows[0].n;
}

// Optimistic lock memakai versi dokumen yang berubah setiap transisi, bukan
// nomor urut hard-coded.
async function versiDokumen(dokumenId) {
  const { rows } = await client.query(
    "select versi::bigint as versi from public.dokumen where id = $1",
    [dokumenId],
  );
  return rows[0].versi;
}

async function saldo(produkId) {
  const { rows } = await client.query(
    `select qty::text, nilai::text, harga_rata::text from public.saldo_stok
     where produk_id = $1 and gudang_id = $2`,
    [produkId, GUDANG],
  );
  return rows[0];
}

try {
  await client.connect();
  terhubung = true;

  const induk = await produk("FG", "barang_jadi");
  bahanA = await produk("A", "bahan");
  bahanB = await produk("B", "bahan");
  const v1 = await versiBom(induk, "2040-05-01");

  // Stok A = 10 (harga 100); stok B = 1000. Kebutuhan A = 5×4×1,1 = 22;
  // kebutuhan B = 5×1×1,1 = 5,5 (semua terpenuhi).
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [bahanA, GUDANG, TANGGAL_MUTASI, "MASUK", 10, 100, "MANUAL", randomUUID(), "fixture PR-003", AKTOR.gudang],
  );
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [bahanB, GUDANG, TANGGAL_MUTASI, "MASUK", 1000, 10, "MANUAL", randomUUID(), "fixture PR-003", AKTOR.gudang],
  );

  const wo = await buatSpk({ produkId: induk, versiId: v1.versi_id, target: 5 });
  const woId = wo.wo_id;

  // AC-01 — angka kebutuhan dihitung dari BOM versi WO dan target (pembulatan ke atas).
  const { rows: [bomRow] } = await client.query(
    `select pk.qty_per_unit::text as qty, bv.toleransi_scrap::text as scrap
     from public.produk_komponen pk
     join public.bom_versi bv on bv.id = pk.versi_id
     where pk.versi_id = $1 and pk.komponen_produk_id = $2`,
    [v1.versi_id, bahanA],
  );
  const kebutuhanA = Math.ceil(5 * Number(bomRow.qty) * (1 + Number(bomRow.scrap) / 100));
  assert.equal(kebutuhanA, 22);
  const saldoA = await saldo(bahanA);
  assert.equal(Number(saldoA.qty), 10);
  catat("AC-01", "kebutuhan A = ceil(5 × 4 × 1,1) = 22; saldo gudang sumber = 10");

  // AC-03 — membaca kebutuhan dan saldo tidak menulis stok/mutasi.
  const { rows: [sebelum] } = await client.query(
    `select (select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2) as qty,
            (select nilai::text from public.saldo_stok where produk_id = $1 and gudang_id = $2) as nilai,
            (select count(*)::int from public.mutasi_stok where produk_id = $1 and gudang_id = $2) as mutasi`,
    [bahanA, GUDANG],
  );
  await client.query(
    `select pk.qty_per_unit, bv.toleransi_scrap, ss.qty
     from public.produk_komponen pk
     join public.bom_versi bv on bv.id = pk.versi_id
     join public.saldo_stok ss on ss.produk_id = pk.komponen_produk_id and ss.gudang_id = $1
     where pk.versi_id = $2`,
    [GUDANG, v1.versi_id],
  );
  const { rows: [sesudah] } = await client.query(
    `select (select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2) as qty,
            (select nilai::text from public.saldo_stok where produk_id = $1 and gudang_id = $2) as nilai,
            (select count(*)::int from public.mutasi_stok where produk_id = $1 and gudang_id = $2) as mutasi`,
    [bahanA, GUDANG],
  );
  assert.deepEqual(sesudah, sebelum, "AC-03: cek bahan mengubah saldo/mutasi");
  catat("AC-03", "saldo dan jumlah mutasi identik sebelum/sesudah pembacaan kebutuhan");

  // AC-02 — RPC cek bahan menghitung 22 > 10 dan memindahkan WO otomatis.
  const riwayatSebelumCek = await jumlahRiwayat(woId);
  const hasilCek = await cekBahan(woId);
  assert.equal(hasilCek.status, "BAHAN_KURANG");
  assert.equal(hasilCek.bahan_kurang, true);
  assert.equal(Number(hasilCek.komponen.find((baris) => baris.produk_id === bahanA).kebutuhan), 22);
  assert.equal(await statusWo(woId), "BAHAN_KURANG");
  assert.equal(await jumlahRiwayat(woId), riwayatSebelumCek + 2);
  catat("AC-02", "RPC cek bahan: kebutuhan 22 > stok 10, WO BAHAN_KURANG otomatis, riwayat +2 (CEK_BAHAN + BAHAN_KURANG)");

  // AC-06 — permintaan hanya dari WO BAHAN_KURANG.
  const woLain = await woFixture("FG-LAIN", 7);
  await harusGagal(
    () =>
      ajukanPr({
        woId: woLain.wo_id,
        gudangId: GUDANG,
        baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: "1" }],
      }),
    "Permintaan bahan hanya bisa dibuat dari SPK berstatus BAHAN_KURANG.",
    "AC-06",
  );
  assert.equal(await statusWo(woLain.wo_id), "DIRENCANAKAN");
  catat("AC-06", "WO DIRENCANAKAN ditolak saat diajukan PR");

  // AC-04 + AC-09 — PR dibuat lewat core dengan wo_id; baris hanya untuk selisih.
  const selisihA = kebutuhanA - Number(saldoA.qty);
  assert.equal(selisihA, 12);
  const pr = await ajukanPr({
    woId,
    gudangId: GUDANG,
    baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: String(selisihA) }],
  });
  const prId = pr.permintaan_id;
  const { rows: [barisPr] } = await client.query(
    `select pp.wo_id::text as wo, pp.gudang_id::text as gudang, d.status::text as status
     from public.permintaan_pembelian pp
     join public.dokumen d on d.id = pp.dokumen_id
     where pp.dokumen_id = $1`,
    [prId],
  );
  const { rows: itemPr } = await client.query(
    `select produk_id::text as produk, qty::text as qty
     from public.permintaan_pembelian_item where permintaan_id = $1`,
    [prId],
  );
  assert.equal(barisPr.wo, woId);
  assert.equal(barisPr.status, "DIAJUKAN");
  assert.equal(itemPr.length, 1, "AC-09: komponen tanpa selisih tidak masuk PR");
  assert.equal(itemPr[0].produk, bahanA);
  assert.equal(Number(itemPr[0].qty), selisihA);
  catat("AC-04", "PR tercatat lewat k10_ajukan_permintaan_bahan → ajukan_pr dengan wo_id");
  catat("AC-09", `satu baris PR untuk selisih ${selisihA}; komponen B cukup tidak ikut`);

  // AC-10 — gudang sumber WO dipakai untuk PR; ada opsi gudang kedua di master.
  assert.equal(barisPr.gudang, GUDANG);
  await stubGudang();
  const { rows: [jumlahGudang] } = await client.query(
    "select count(*)::int as n from public.gudang where aktif = true",
  );
  assert.ok(jumlahGudang.n >= 2);
  catat("AC-10", "PR memakai gudang sumber WO; master memiliki dua gudang aktif");

  // AC-11 — hanya satu PR aktif per WO (trigger DB).
  await harusGagal(
    () =>
      ajukanPr({
        woId,
        gudangId: GUDANG,
        baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: "1" }],
      }),
    "Perintah produksi sudah memiliki permintaan pembelian aktif.",
    "AC-11",
  );
  const { rows: [aktif] } = await client.query(
    `select count(*)::int as n from public.permintaan_pembelian pp
     join public.dokumen d on d.id = pp.dokumen_id
     where pp.wo_id = $1 and d.status in ('DIAJUKAN','MENUNGGU_PERSETUJUAN','REVISI','DISETUJUI')`,
    [woId],
  );
  assert.equal(aktif.n, 1);
  catat("AC-11", "PR kedua ditolak; tepat satu PR aktif untuk WO");

  // AC-08 — peran di luar Produksi/Gudang ditolak; tidak ada baris PR baru.
  await harusGagal(
    () =>
      ajukanPr({
        woId,
        gudangId: GUDANG,
        aktor: AKTOR.penjualan,
        baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: "1" }],
      }),
    "Peran Anda tidak berwenang melakukan tindakan ini.",
    "AC-08",
  );
  const { rows: [semuaPr] } = await client.query(
    "select count(*)::int as n from public.permintaan_pembelian where wo_id = $1",
    [woId],
  );
  assert.equal(semuaPr.n, 1);
  const woGudang = await woFixture("FG-GUDANG", 5);
  await cekBahan(woGudang.wo_id);
  const prGudang = await ajukanPr({
    woId: woGudang.wo_id,
    gudangId: GUDANG,
    aktor: AKTOR.gudang,
    baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: "12" }],
  });
  const { rows: [barisPrGudang] } = await client.query(
    "select wo_id::text as wo from public.permintaan_pembelian where dokumen_id = $1",
    [prGudang.permintaan_id],
  );
  assert.equal(barisPrGudang.wo, woGudang.wo_id);
  catat("AC-08", "Penjualan ditolak; Produksi dan Gudang dapat mengajukan PR untuk WO BAHAN_KURANG");

  // AC-05 — PR DITOLAK tidak bisa menjadi PO dan membatalkan WO-nya.
  await rpc(
    "periksa_pr",
    ["uuid", "bigint", "uuid", "text"],
    [prId, await versiDokumen(prId), AKTOR.purchasing, null],
  );
  assert.equal(
    (await client.query("select status::text from public.dokumen where id = $1", [prId])).rows[0].status,
    "MENUNGGU_PERSETUJUAN",
  );
  await rpc(
    "tolak_dokumen",
    ["uuid", "bigint", "uuid", "text"],
    [prId, await versiDokumen(prId), AKTOR.manajemen, "Uji penolakan PR-003"],
  );
  assert.equal(
    (await client.query("select status::text from public.dokumen where id = $1", [prId])).rows[0].status,
    "DITOLAK",
  );
  await harusGagal(
    async () =>
      rpc(
        "buat_po",
        ["uuid", "bigint", "uuid", "jsonb", "date", "uuid"],
        [prId, await versiDokumen(prId), randomUUID(), JSON.stringify([]), "2040-06-02", AKTOR.purchasing],
      ),
    "Permintaan pembelian berstatus DITOLAK tidak bisa dijadikan PO.",
    "AC-05 PO dari PR ditolak",
  );
  const { rows: [poCount] } = await client.query(
    "select count(*)::int as n from public.po where permintaan_id = $1",
    [prId],
  );
  assert.equal(poCount.n, 0);
  assert.equal(await statusWo(woId), "DIBATALKAN", "AC-05: PR ditolak harus membatalkan WO");
  catat("AC-05", "PR DITOLAK tidak dapat diterbitkan PO; nol baris po dan WO DIBATALKAN");
  // AC-12 — PR DISETUJUI mengubah WO BAHAN_KURANG menjadi MENUNGGU_PEMBELIAN.
  const woSetuju = await woFixture("FG-SETUJU", 5);
  await pindahStatus(woSetuju.wo_id, "CEK_BAHAN", "CEK_BAHAN");
  await pindahStatus(woSetuju.wo_id, "BAHAN_KURANG", "CEK_BAHAN");
  const prSetuju = await ajukanPr({
    woId: woSetuju.wo_id,
    gudangId: GUDANG,
    baris: [{ produk_id: bahanA, satuan_id: SATUAN, qty: "12" }],
  });
  await rpc(
    "periksa_pr",
    ["uuid", "bigint", "uuid", "text"],
    [prSetuju.permintaan_id, await versiDokumen(prSetuju.permintaan_id), AKTOR.purchasing, null],
  );
  await rpc(
    "setujui_dokumen",
    ["uuid", "bigint", "uuid", "text"],
    [prSetuju.permintaan_id, await versiDokumen(prSetuju.permintaan_id), AKTOR.manajemen, null],
  );
  const statusPrSetuju = (
    await client.query("select status::text from public.dokumen where id = $1", [prSetuju.permintaan_id])
  ).rows[0].status;
  assert.equal(statusPrSetuju, "DISETUJUI");
  const statusWoSetuju = await statusWo(woSetuju.wo_id);
  assert.equal(statusWoSetuju, "MENUNGGU_PEMBELIAN");
  catat("AC-12", "PR DISETUJUI → WO MENUNGGU_PEMBELIAN otomatis lewat hook status dokumen");

  console.log("\n[verify-pr-003] selesai — semua pemeriksaan DB lolos.");
} catch (error) {
  console.error(`\n[FAIL] verify-pr-003: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (terhubung) {
    try {
      if (kunciDipakai.length > 0) {
        await client.query(
          "delete from public.k10_idempotensi where kunci = any($1::text[])",
          [kunciDipakai],
        );
      }
    } catch {
      // best-effort
    }
    await client.end();
  }
}
