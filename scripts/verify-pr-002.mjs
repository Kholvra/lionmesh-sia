#!/usr/bin/env node
// PR-002 — Perintah produksi: bukti database pada stack lokal.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar).
// Jalankan: node scripts/verify-pr-002.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-002 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
  gudang: "f0080000-0000-4000-8100-000000000003",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG = "f0080000-0000-4000-8000-000000000002";
const TANGGAL = "2040-05-20";
const PREFIX = `PR002-${randomUUID().slice(0, 8)}`;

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

async function versiBom(produkId, berlaku) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  const { rows } = await client.query(
    `select public.k10_simpan_versi_bom($1::uuid, $2::uuid, $3::date, 0::numeric, 0::numeric, $4::jsonb, $5::text) as hasil`,
    [
      AKTOR.produksi,
      produkId,
      berlaku,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 2, urutan: 1 },
      ]),
      kunci,
    ],
  );
  return rows[0].hasil;
}

// Setiap WO butuh pasangan (bom_versi_id, produk_id) yang unik: constraint
// uq_perintah_produksi_versi_produk melarang dua WO pada versi BOM yang sama.
async function woFixture(kode) {
  const produkId = await produk(kode, "barang_jadi");
  const v = await versiBom(produkId, "2040-05-01");
  return { produkId, versiId: v.versi_id };
}

let bahan;

async function buatSpk({
  aktor = AKTOR.produksi,
  produkId,
  versiId,
  tanggal = TANGGAL,
  target = 100,
  tglTarget = "2040-05-30",
  gudangId = GUDANG,
}) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  const { rows } = await client.query(
    `select public.k10_buat_spk($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::numeric, $8::text) as hasil`,
    [aktor, produkId, versiId, gudangId, tanggal, tglTarget, target, kunci],
  );
  return rows[0].hasil;
}

async function statusWo(woId) {
  const { rows } = await client.query(
    "select status::text, versi::text from public.dokumen where id = $1",
    [woId],
  );
  return rows[0];
}

async function riwayat(woId) {
  const { rows } = await client.query(
    `select aksi, status_tujuan, actor_id::text, created_at
     from public.riwayat_status where dokumen_id = $1 order by created_at, id`,
    [woId],
  );
  return rows;
}

async function pindahStatus({ aktor, woId, tujuan, aksi, alasan = null }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  const { rows } = await client.query(
    `select public.k10_pindah_status_spk($1::uuid, $2::uuid, null::bigint, $3::text, $4::text, $5::text, $6::text) as hasil`,
    [aktor, woId, tujuan, aksi, kunci, alasan],
  );
  return rows[0].hasil;
}

async function ubahWo({ woId, versi, target, tglTarget, gudangId, aktor = AKTOR.produksi }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  const { rows } = await client.query(
    `select public.k10_ubah_spk($1::uuid, $2::uuid, $3::bigint, $4::numeric, $5::date, $6::uuid, $7::text) as hasil`,
    [aktor, woId, versi, target, tglTarget, gudangId, kunci],
  );
  return rows[0].hasil;
}

try {
  await client.connect();
  terhubung = true;

  const produkJadi = await produk("FG", "barang_jadi");
  bahan = await produk("BAHAN", "bahan");
  const v1 = await versiBom(produkJadi, "2040-05-01");
  const v2 = await versiBom(produkJadi, "2040-06-01");

  // AC-01 — WO baru memakai nomor core/dokumen dan status awal DIRENCANAKAN.
  const wo1 = await buatSpk({ produkId: produkJadi, versiId: v1.versi_id });
  const woId = wo1.wo_id;
  const awal = await statusWo(woId);
  const { rows: [barisWo] } = await client.query(
    `select produk_id::text as produk, bom_versi_id::text as versi, gudang_id::text as gudang,
            target_qty::text as target, tanggal_perintah::text as tanggal,
            tgl_target_selesai::text as target_selesai
     from public.perintah_produksi where dokumen_id = $1`,
    [woId],
  );
  assert.equal(awal.status, "DIRENCANAKAN");
  assert.match(wo1.dokumen.nomor, /^WO\/2040\/05\/\d{4}$/);
  assert.equal(barisWo.produk, produkJadi);
  assert.equal(barisWo.versi, v1.versi_id);
  assert.equal(barisWo.gudang, GUDANG);
  assert.equal(barisWo.target, "100.0000");
  assert.equal(barisWo.tanggal, TANGGAL);
  assert.equal(barisWo.target_selesai, "2040-05-30");
  catat("AC-01", "WO tersimpan lengkap, bernomor core, berstatus DIRENCANAKAN");

  // AC-02 — tiga nomor unik dan urut dari dokumen_counter.
  const f2 = await woFixture("FG2");
  const wo2 = await buatSpk({ produkId: f2.produkId, versiId: f2.versiId, target: 200 });
  const f3 = await woFixture("FG3");
  const wo3 = await buatSpk({ produkId: f3.produkId, versiId: f3.versiId, target: 300 });
  const nomor = [wo1.dokumen.nomor, wo2.dokumen.nomor, wo3.dokumen.nomor];
  assert.equal(new Set(nomor).size, 3);
  const urut = nomor.map((item) => Number(item.split("/")[3]));
  assert.equal(urut[1], urut[0] + 1);
  assert.equal(urut[2], urut[1] + 1);
  catat("AC-02", `nomor ${nomor.join(", ")} unik dan berurutan (format WO/YYYY/MM/URUT)`);

  // AC-06 — WO tetap memakai versi 1 walaupun versi 2 sudah ada.
  assert.equal(barisWo.versi, v1.versi_id);
  assert.notEqual(v1.versi_id, v2.versi_id);
  catat("AC-06", "WO menyimpan versi BOM yang dipilih; versi baru tidak menggantikannya");

  // AC-03 — target qty nol/negatif ditolak.
  for (const target of [0, -1]) {
    await harusGagal(
      () => buatSpk({ produkId: produkJadi, versiId: v1.versi_id, target }),
      "Target jumlah harus lebih dari nol.",
      `AC-03 target=${target}`,
    );
  }
  catat("AC-03", "target 0 dan -1 ditolak tanpa dokumen baru");

  // AC-12 — tanggal target sebelum tanggal perintah ditolak.
  await harusGagal(
    () =>
      buatSpk({
        produkId: produkJadi,
        versiId: v1.versi_id,
        tanggal: TANGGAL,
        tglTarget: "2040-05-19",
      }),
    "Tanggal target selesai tidak boleh sebelum tanggal perintah.",
    "AC-12",
  );
  catat("AC-12", "tgl_target_selesai mundur ditolak");

  // AC-08 — hanya Produksi yang boleh membuat WO lewat RPC.
  await harusGagal(
    () => buatSpk({ aktor: AKTOR.gudang, produkId: produkJadi, versiId: v1.versi_id }),
    "Peran Anda tidak berwenang melakukan tindakan ini.",
    "AC-08",
  );
  catat("AC-08", "actor Gudang ditolak RPC k10_buat_spk");

  // AC-07 — tanpa versi BOM yang berlaku, WO ditolak.
  await harusGagal(
    () => buatSpk({ produkId: produkJadi, versiId: randomUUID() }),
    "Versi BOM tidak ditemukan.",
    "AC-07 tanpa versi",
  );
  await harusGagal(
    () =>
      buatSpk({
        produkId: produkJadi,
        versiId: v2.versi_id,
        tanggal: "2040-05-01",
      }),
    "Versi BOM belum berlaku pada tanggal perintah.",
    "AC-07 versi belum berlaku",
  );
  catat("AC-07", "WO tanpa versi BOM berlaku ditolak (DB; pesan UI berbeda)");

  // AC-04 — dua perubahan status: riwayat bertambah, baris lama tidak berubah.
  const riwayatAwal = await riwayat(woId);
  assert.equal(riwayatAwal.length, 1, "AC-04: riwayat awal BUAT");
  await pindahStatus({ aktor: AKTOR.gudang, woId, tujuan: "CEK_BAHAN", aksi: "CEK_BAHAN" });
  const riwayatSatu = await riwayat(woId);
  assert.equal(riwayatSatu.length, 2);
  assert.deepEqual(riwayatSatu[0], riwayatAwal[0], "AC-04: baris lama tidak berubah");
  assert.equal(riwayatSatu[1].status_tujuan, "CEK_BAHAN");
  assert.equal(riwayatSatu[1].actor_id, AKTOR.gudang);
  assert.ok(riwayatSatu[1].created_at, "AC-04: waktu tercatat");
  await pindahStatus({ aktor: AKTOR.gudang, woId, tujuan: "BAHAN_CUKUP", aksi: "CEK_BAHAN" });
  await pindahStatus({ aktor: AKTOR.gudang, woId, tujuan: "BERJALAN", aksi: "MULAI" });
  const riwayatAkhir = await riwayat(woId);
  assert.equal(riwayatAkhir.length, 4);
  assert.deepEqual(riwayatAkhir.slice(0, 2), riwayatSatu);
  assert.equal((await statusWo(woId)).status, "BERJALAN");
  catat("AC-04", "tiga transisi tercatat dengan aktor/waktu; riwayat lama utuh");

  // AC-10 — batal dari BERJALAN ditolak; status tidak berubah.
  await harusGagal(
    () =>
      pindahStatus({
        aktor: AKTOR.produksi,
        woId,
        tujuan: "DIBATALKAN",
        aksi: "BATAL",
        alasan: "salah input",
      }),
    "Transisi status SPK tidak diizinkan.",
    "AC-10",
  );
  assert.equal((await statusWo(woId)).status, "BERJALAN");
  catat("AC-10", "batal dari BERJALAN ditolak; status tetap BERJALAN");

  // AC-11 — transisi di luar tabel ditolak (dua kasus).
  await harusGagal(
    () =>
      pindahStatus({
        aktor: AKTOR.gudang,
        woId: wo2.wo_id,
        tujuan: "BERJALAN",
        aksi: "MULAI",
      }),
    "Transisi status SPK tidak diizinkan.",
    "AC-11 DIRENCANAKAN→BERJALAN",
  );
  assert.equal((await statusWo(wo2.wo_id)).status, "DIRENCANAKAN");
  // Fixture status terminal: tulis langsung ke dokumen untuk menguji penjaga transisi.
  await client.query(
    "update public.dokumen set status = 'SELESAI' where id = $1",
    [wo3.wo_id],
  );
  const riwayatSebelumTerminal = (await riwayat(wo3.wo_id)).length;
  await harusGagal(
    () =>
      pindahStatus({
        aktor: AKTOR.gudang,
        woId: wo3.wo_id,
        tujuan: "BERJALAN",
        aksi: "MULAI",
      }),
    "Transisi status SPK tidak diizinkan.",
    "AC-11 SELESAI→BERJALAN",
  );
  assert.equal((await statusWo(wo3.wo_id)).status, "SELESAI");
  assert.equal((await riwayat(wo3.wo_id)).length, riwayatSebelumTerminal);
  catat("AC-11", "dua transisi di luar tabel ditolak; status dan riwayat tidak berubah");

  // AC-09 + AC-05 — batal wajib alasan; batal sah tidak menghapus baris.
  const fBatal = await woFixture("FGBATAL");
  const woBatal = await buatSpk({ produkId: fBatal.produkId, versiId: fBatal.versiId, target: 400 });
  await harusGagal(
    () =>
      pindahStatus({
        aktor: AKTOR.produksi,
        woId: woBatal.wo_id,
        tujuan: "DIBATALKAN",
        aksi: "BATAL",
      }),
    "Alasan pembatalan wajib diisi.",
    "AC-09",
  );
  assert.equal((await statusWo(woBatal.wo_id)).status, "DIRENCANAKAN");
  catat("AC-09", "batal tanpa alasan ditolak; status tidak berubah");
  await pindahStatus({
    aktor: AKTOR.produksi,
    woId: woBatal.wo_id,
    tujuan: "DIBATALKAN",
    aksi: "BATAL",
    alasan: "Uji pembatalan PR-002",
  });
  assert.equal((await statusWo(woBatal.wo_id)).status, "DIBATALKAN");
  await harusGagal(
    () =>
      client.query("delete from public.perintah_produksi where dokumen_id = $1", [
        woBatal.wo_id,
      ]),
    "tidak bisa dihapus",
    "AC-05 hapus",
  );
  const { rows: [masihAda] } = await client.query(
    "select count(*)::int as n from public.perintah_produksi where dokumen_id = $1",
    [woBatal.wo_id],
  );
  assert.equal(masihAda.n, 1, "AC-05: baris WO harus tetap ada");
  catat("AC-05", "WO tidak bisa dihapus; batal mengubah status dan menyimpan baris");

  // AC-13 — target, tanggal, dan gudang hanya diubah saat DIRENCANAKAN.
  const gudangKedua = randomUUID();
  await client.query(
    `insert into public.gudang (id, kode, nama, created_by, updated_by)
     values ($1, $2, $3, $4, $4)`,
    [gudangKedua, `${PREFIX}-GUDANG-2`, `Gudang kedua ${PREFIX}`, AKTOR.produksi],
  );
  const fEdit = await woFixture("FG-EDIT");
  const woEdit = await buatSpk({ produkId: fEdit.produkId, versiId: fEdit.versiId, target: 100 });
  const versiAwalEdit = Number((await statusWo(woEdit.wo_id)).versi);
  const riwayatAwalEdit = (await riwayat(woEdit.wo_id)).length;
  await ubahWo({
    woId: woEdit.wo_id, versi: versiAwalEdit, target: 200,
    tglTarget: "2040-06-15", gudangId: gudangKedua,
  });
  const { rows: [barisEdit] } = await client.query(
    `select target_qty::text as target, tgl_target_selesai::text as tgl, gudang_id::text as gudang
     from public.perintah_produksi where dokumen_id = $1`,
    [woEdit.wo_id],
  );
  assert.equal(barisEdit.target, "200.0000");
  assert.equal(barisEdit.tgl, "2040-06-15");
  assert.equal(barisEdit.gudang, gudangKedua);
  assert.equal(Number((await statusWo(woEdit.wo_id)).versi), versiAwalEdit + 1);
  assert.equal((await riwayat(woEdit.wo_id)).length, riwayatAwalEdit, "AC-13: ubah data bukan transisi status");

  const fEditGagal = await woFixture("FG-EDIT-GAGAL");
  const woEditGagal = await buatSpk({ produkId: fEditGagal.produkId, versiId: fEditGagal.versiId, target: 100 });
  const versiEditGagal = Number((await statusWo(woEditGagal.wo_id)).versi);
  await harusGagal(
    () => ubahWo({
      woId: woEditGagal.wo_id, versi: versiEditGagal,
      target: 0, tglTarget: "2040-05-30", gudangId: GUDANG,
    }),
    "Target jumlah harus lebih dari nol.",
    "AC-13 target 0",
  );
  await pindahStatus({
    aktor: AKTOR.gudang, woId: woEditGagal.wo_id, tujuan: "CEK_BAHAN", aksi: "CEK_BAHAN",
  });
  const versiSetelahCek = Number((await statusWo(woEditGagal.wo_id)).versi);
  await harusGagal(
    () => ubahWo({
      woId: woEditGagal.wo_id, versi: versiSetelahCek,
      target: 300, tglTarget: "2040-05-30", gudangId: GUDANG,
    }),
    "Perintah sudah diproses. Data tidak bisa diubah pada status CEK_BAHAN.",
    "AC-13 status CEK_BAHAN",
  );
  catat("AC-13", "ubah target/tanggal/gudang saat DIRENCANAKAN; target 0 dan WO CEK_BAHAN ditolak");

  console.log("\n[verify-pr-002] selesai — semua pemeriksaan DB lolos.");
} catch (error) {
  console.error(`\n[FAIL] verify-pr-002: ${error instanceof Error ? error.message : String(error)}\n`);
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
