#!/usr/bin/env node
// PR-001 — BOM berversi dan toleransi: bukti database pada stack lokal.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar). Skrip ini memakai
// produk fixture berkode unik dan RPC k10_simpan_versi_bom; baris BOM bersifat
// append-only, jadi pembersihan hanya best-effort.
//
// Jalankan: node scripts/verify-pr-001.mjs
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-001 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
};
const kunciDipakai = [];
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const TANGGAL_1 = "2040-05-01";
const TANGGAL_2 = "2040-06-01";
const PREFIX = `PR001-${randomUUID().slice(0, 8)}`;

const client = new Client({ connectionString: DB_URL });
let terhubung = false;
let gagal = null;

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
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function produk(kode, tipe, aktif = true) {
  const id = randomUUID();
  await client.query(
    `insert into public.produk (id, kode, nama, tipe, satuan_dasar_id, aktif, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7, $7)`,
    [id, `${PREFIX}-${kode}`, `${kode} ${PREFIX}`, tipe, SATUAN, aktif, AKTOR.produksi],
  );
  return id;
}

async function simpanVersi({ produkId, berlaku, scrap, reject, komponen }) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  const { rows } = await client.query(
    `select public.k10_simpan_versi_bom($1::uuid, $2::uuid, $3::date, $4::numeric, $5::numeric, $6::jsonb, $7::text) as hasil`,
    [
      AKTOR.produksi,
      produkId,
      berlaku,
      scrap,
      reject,
      JSON.stringify(komponen),
      kunci,
    ],
  );
  return rows[0].hasil;
}

async function komponenSatu(versiId) {
  const { rows } = await client.query(
    `select komponen_produk_id::text as id, qty_per_unit::text as qty
     from public.produk_komponen where versi_id = $1 order by urutan`,
    [versiId],
  );
  return rows;
}

async function jumlahVersi(produkId) {
  const { rows } = await client.query(
    "select count(*)::int as jumlah from public.bom_versi where produk_id = $1",
    [produkId],
  );
  return rows[0].jumlah;
}

async function versiBerlaku(produkId, tanggal) {
  const { rows } = await client.query(
    `select id::text from public.bom_versi
     where produk_id = $1 and berlaku_dari <= $2::date
     order by berlaku_dari desc, id desc limit 1`,
    [produkId, tanggal],
  );
  return rows[0]?.id ?? null;
}

try {
  await client.connect();
  terhubung = true;

  const induk = await produk("FG", "barang_jadi");
  const bahanA = await produk("A", "bahan");
  const bahanB = await produk("B", "bahan");
  const nonaktif = await produk("NONAKTIF", "bahan", false);
  const ujiValidasi = await produk("VALIDASI", "bahan");
  const tanpaVersi = await produk("TANPAVERSI", "bahan");

  // AC-05 — produk nonaktif ditolak oleh RPC (PRE-02).
  await harusGagal(
    () =>
      simpanVersi({
        produkId: nonaktif,
        berlaku: TANGGAL_1,
        scrap: 0,
        reject: 0,
        komponen: [{ komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 }],
      }),
    "Produk tidak ditemukan atau tidak aktif.",
    "AC-05",
  );
  assert.equal(await jumlahVersi(nonaktif), 0, "AC-05: tidak ada versi untuk produk nonaktif");
  catat("AC-05", "produk nonaktif ditolak; nol baris bom_versi");

  // AC-01 — versi 1 berisi dua komponen bahan dengan qty positif.
  const v1 = await simpanVersi({
    produkId: induk,
    berlaku: TANGGAL_1,
    scrap: 2.5,
    reject: 1.5,
    komponen: [
      { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 2, urutan: 1 },
      { komponen_produk_id: bahanB, satuan_id: SATUAN, qty_per_unit: 3, urutan: 2 },
    ],
  });
  assert.equal(Number(v1.versi), 1);
  assert.equal(Number(v1.jumlah_komponen), 2);
  assert.equal((await komponenSatu(v1.versi_id)).length, 2);
  catat("AC-01", "versi 1 tersimpan dengan dua komponen bertipe bahan");

  // AC-02 + AC-03 — versi 2 hanya A; versi 1 tidak berubah (isu dan toleransi).
  const v2 = await simpanVersi({
    produkId: induk,
    berlaku: TANGGAL_2,
    scrap: 7,
    reject: 6,
    komponen: [
      { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 5, urutan: 1 },
    ],
  });
  assert.equal(Number(v2.versi), 2);
  const { rows: [versi1] } = await client.query(
    `select berlaku_dari::text, toleransi_scrap::text as scrap, toleransi_reject::text as reject
     from public.bom_versi where id = $1`,
    [v1.versi_id],
  );
  const { rows: [versi2] } = await client.query(
    `select berlaku_dari::text, toleransi_scrap::text as scrap, toleransi_reject::text as reject
     from public.bom_versi where id = $1`,
    [v2.versi_id],
  );
  assert.equal(versi1.berlaku_dari, TANGGAL_1);
  assert.equal(versi1.scrap, "2.5000");
  assert.equal(versi1.reject, "1.5000");
  assert.equal(versi2.scrap, "7.0000");
  assert.equal(versi2.reject, "6.0000");
  assert.deepEqual(
    (await komponenSatu(v1.versi_id)).map((baris) => baris.id).sort(),
    [bahanA, bahanB].sort(),
  );
  assert.deepEqual(
    (await komponenSatu(v2.versi_id)).map((baris) => baris.id),
    [bahanA],
  );
  catat("AC-02", "versi 1 tetap A+B dan tanggalnya tidak berubah setelah versi 2");
  catat("AC-03", "toleransi scrap/reject tersimpan per versi (2.5/1.5 vs 7/6)");

  for (const qty of [0, -1]) {
    await harusGagal(
      () =>
        simpanVersi({
          produkId: ujiValidasi,
          berlaku: TANGGAL_1,
          scrap: 0,
          reject: 0,
          komponen: [
            { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: qty, urutan: 1 },
          ],
        }),
      "tidak valid",
      `AC-04 qty=${qty} (pesan DB: Baris komponen BOM tidak lengkap atau tidak valid.)`,
    );
  }
  assert.equal(await jumlahVersi(ujiValidasi), 0, "AC-04: tidak ada versi tersimpan");
  catat("AC-04", "qty 0 dan -1 ditolak DB; nol baris bom_versi (pesan UI tidak diuji)");

  // AC-10 — duplikat, tanpa komponen, dan bukan bahan ditolak.
  const basis = {
    produkId: ujiValidasi,
    berlaku: TANGGAL_1,
    scrap: 0,
    reject: 0,
  };
  await harusGagal(
    () => simpanVersi({ ...basis, komponen: [] }),
    "Tanggal berlaku dan minimal satu komponen wajib diisi.",
    "AC-10 tanpa komponen",
  );
  await harusGagal(
    () =>
      simpanVersi({
        ...basis,
        komponen: [
          { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
          { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 2, urutan: 2 },
        ],
      }),
    "duplicate key value",
    "AC-10 komponen duplikat",
  );
  await harusGagal(
    () =>
      simpanVersi({
        ...basis,
        komponen: [
          { komponen_produk_id: induk, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
        ],
      }),
    "Komponen BOM harus berupa produk bertipe bahan.",
    "AC-10 komponen bukan bahan",
  );
  assert.equal(await jumlahVersi(ujiValidasi), 0, "AC-10: tidak ada versi tersimpan");
  catat("AC-10", "tiga kasus invalid ditolak; nol baris bom_versi/produk_komponen");

  // AC-11 — tanggal sama atau lebih awal ditolak.
  for (const berlaku of [TANGGAL_2, "2040-04-30"]) {
    await harusGagal(
      () =>
        simpanVersi({
          produkId: induk,
          berlaku,
          scrap: 0,
          reject: 0,
          komponen: [
            { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
          ],
        }),
      "Tanggal berlaku versi baru harus setelah versi terakhir.",
      `AC-11 berlaku=${berlaku}`,
    );
  }
  assert.equal(await jumlahVersi(induk), 2, "AC-11: jumlah versi tetap dua");
  catat("AC-11", "berlaku_dari sama/lebih awal ditolak; jumlah versi tetap 2");

  // AC-12 — toleransi di luar [0, 100) ditolak (scrap dan reject).
  for (const [scrap, reject] of [[-1, 0], [100, 0], [0, -1], [0, 100]]) {
    await harusGagal(
      () =>
        simpanVersi({
          produkId: tanpaVersi,
          berlaku: TANGGAL_1,
          scrap,
          reject,
          komponen: [
            { komponen_produk_id: bahanA, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
          ],
        }),
      "Toleransi scrap dan reject harus antara 0 dan kurang dari 100 persen.",
      `AC-12 scrap=${scrap} reject=${reject}`,
    );
  }
  assert.equal(await jumlahVersi(tanpaVersi), 0, "AC-12: tidak ada versi tersimpan");
  catat("AC-12", "empat nilai toleransi di luar rentang ditolak; nol baris tersimpan");

  // AC-08 — DDL BOM tidak memuat kolom stok/harga (INV-02).
  const { rows: kolom } = await client.query(
    `select table_name, column_name from information_schema.columns
     where table_schema = 'public' and table_name in ('bom', 'bom_versi', 'produk_komponen')`,
  );
  const terlarang = kolom.filter((baris) =>
    ["stok", "harga", "harga_rata"].includes(baris.column_name),
  );
  assert.deepEqual(terlarang, [], "AC-08: kolom stok/harga ditemukan di tabel BOM");
  catat("AC-08", "tiga tabel BOM tidak memiliki kolom stok/harga/harga_rata");

  // AC-13 — pencarian versi berlaku (query yang sama dengan core getBomVersiBerlaku).
  assert.equal(await versiBerlaku(induk, "2040-04-30"), null);
  assert.equal(await versiBerlaku(induk, TANGGAL_1), v1.versi_id);
  assert.equal(await versiBerlaku(induk, "2040-05-31"), v1.versi_id);
  assert.equal(await versiBerlaku(induk, TANGGAL_2), v2.versi_id);
  catat("AC-13", "sebelum/sama/di antara/setelah tanggal berlaku sesuai urutan versi");

  // Tambahan B-03 — authenticated tidak bisa menulis langsung ke bom_versi.
  const { rows: [sebelumTulis] } = await client.query(
    "select toleransi_scrap::text as scrap from public.bom_versi where id = $1",
    [v1.versi_id],
  );
  await client.query("begin");
  try {
    await client.query("set local role authenticated");
    // Update ditolak grant; tanpa savepoint transaksi tetap aborted dan
    // query berikutnya gagal dengan "current transaction is aborted".
    await client.query("savepoint tulis_authenticated");
    let pesanTulis = "";
    try {
      await client.query(
        "update public.bom_versi set toleransi_scrap = 99 where id = $1",
        [v1.versi_id],
      );
    } catch (error) {
      pesanTulis = error instanceof Error ? error.message : String(error);
      await client.query("rollback to savepoint tulis_authenticated");
    }
    assert.match(
      pesanTulis,
      /permission denied/i,
      "B-03: tulis authenticated seharusnya ditolak grant",
    );
  } finally {
    await client.query("rollback");
  }
  const { rows: [sesudahTulis] } = await client.query(
    "select toleransi_scrap::text as scrap from public.bom_versi where id = $1",
    [v1.versi_id],
  );
  assert.equal(
    sesudahTulis.scrap,
    sebelumTulis.scrap,
    "B-03: tulis authenticated tidak boleh berhasil",
  );
  catat("B-03", "peran authenticated ditolak menulis bom_versi (RLS/grant)");

  console.log("\n[verify-pr-001] selesai — semua pemeriksaan DB lolos.");
} catch (error) {
  gagal = error;
  console.error(`\n[FAIL] verify-pr-001: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (terhubung) {
    // Append-only trigger mencegah penghapusan baris BOM; hapus jejak idempotensi
    // yang bisa dihapus, sisanya sengaja ditinggalkan (kode fixture unik).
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
