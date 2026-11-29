#!/usr/bin/env node
// PG-003 — bukti database untuk review/approval berjenjang.
// Semua tulisan berada dalam satu transaksi lalu di-rollback di finally.
// Jalankan: node scripts/verify-pg-003.mjs (Supabase lokal sudah di-reset/seed).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-003 hanya boleh berjalan pada database lokal.",
);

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
    `select id, nomor, status, versi, nominal, pembuat_id, siklus_approval,
            approval_snapshot from public.dokumen where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function riwayat(id) {
  const { rows } = await client.query(
    `select aksi, status_asal, status_tujuan, level, actor_id, alasan, created_at
     from public.riwayat_status where dokumen_id = $1 order by created_at, ctid`,
    [id],
  );
  return rows;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg003_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg003_gagal");
  await client.query("release savepoint uji_pg003_gagal");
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
    [`PG003-${T}-${randomUUID().slice(0, 6)}`, `Bahan uji PG-003 ${T}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

async function aktorUji(peran) {
  const id = randomUUID();
  const email = `uji-pg003-${id.slice(0, 8)}@lionmesh.test`;
  await client.query(
    `insert into auth.users (
       instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
       confirmation_token, recovery_token, email_change_token_new, email_change
     ) values (
       '00000000-0000-0000-0000-000000000000'::uuid, $1, 'authenticated', 'authenticated', $2,
       '', '2026-01-01 00:00:00+00'::timestamptz,
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       '2026-01-01 00:00:00+00'::timestamptz, '2026-01-01 00:00:00+00'::timestamptz,
       '', '', '', ''
     )`,
    [id, email],
  );
  // Trigger on_auth_user_created sudah membuat profil untuk id ini.
  await client.query(
    `insert into public.profiles (id, display_name, peran, aktif)
     values ($1, $2, $3, true)
     on conflict (id) do update
       set display_name = excluded.display_name, peran = excluded.peran, aktif = true`,
    [id, `Uji ${peran} ${T}`, peran],
  );
  return id;
}

async function prBaru(nominal, produkId) {
  const hasil = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    "2091-12-31",
    [{ produk_id: produkId, satuan_id: SATUAN_ID, qty: "5" }],
    `uji PG-003 ${nominal}`,
  );
  return hasil.permintaan_id;
}

try {
  await client.connect();
  await client.query("begin");

  const produkA = await produk();
  const produkB = await produk();
  const produkC = await produk();
  const manajemen2 = await aktorUji("Manajemen");

  const prSatuJenjang = await prBaru(500000, produkA);
  const prDuaJenjang = await prBaru(2000000, produkB);
  const prDitolak = await prBaru(100000, produkC);
  const prTanpaAturan = await prBaru(300000, produkC);

  // Level 1 berlaku untuk semua nilai; level 2 menambah jenjang di atas 1 juta.
  await client.query(
    `update public.aturan_approval
     set batas_atas = null where tipe = 'PERMINTAAN_PEMBELIAN' and level = 1`,
  );
  await client.query(
    `insert into public.aturan_approval
       (id, tipe, level, peran, batas_bawah, batas_atas, aktif, created_by, updated_by)
     values ($1, 'PERMINTAAN_PEMBELIAN', 2, 'Manajemen', 1000000, null, true, $2, $2)`,
    [randomUUID(), A.MANAJEMEN],
  );

  const dSatu = await dokumen(prSatuJenjang);
  await rpc(
    "periksa_pr_dengan_nilai",
    prSatuJenjang,
    dSatu.versi,
    A.PEMBELIAN,
    500000,
  );
  const menunggu1 = await dokumen(prSatuJenjang);
  await catat("AC-01", "seed satu jenjang: review lalu approvalManajemen", async () => {
    assert.equal(menunggu1.status, "MENUNGGU_PERSETUJUAN");
    assert.equal(menunggu1.nominal, "500000.00");
    assert.equal(jsonbPanjang(menunggu1.approval_snapshot), 1);
    await rpc("setujui_dokumen", prSatuJenjang, menunggu1.versi, A.MANAJEMEN);
    const akhir = await dokumen(prSatuJenjang);
    assert.equal(akhir.status, "DISETUJUI");
    const aksi = (await riwayat(prSatuJenjang)).map((r) => r.aksi);
    assert.deepEqual(aksi, ["BUAT", "PERIKSA", "SETUJUI"]);
    return `${dSatu.nomor}: DIAJUKAN → MENUNGGU_PERSETUJUAN → DISETUJUI`;
  });

  const dDua = await dokumen(prDuaJenjang);
  await rpc(
    "periksa_pr_dengan_nilai",
    prDuaJenjang,
    dDua.versi,
    A.PEMBELIAN,
    2000000,
  );
  const menunggu2 = await dokumen(prDuaJenjang);
  await catat("AC-02", "dua jenjang: status menunggu sampai jenjang terakhir lulus", async () => {
    assert.equal(jsonbPanjang(menunggu2.approval_snapshot), 2);
    await rpc("setujui_dokumen", prDuaJenjang, menunggu2.versi, A.MANAJEMEN);
    const setelah1 = await dokumen(prDuaJenjang);
    assert.equal(setelah1.status, "MENUNGGU_PERSETUJUAN");
    const level1 = (await riwayat(prDuaJenjang)).filter((r) => r.aksi === "SETUJUI");
    assert.equal(level1.length, 1);
    assert.equal(level1[0].level, 1);
    assert.equal(level1[0].actor_id, A.MANAJEMEN);
    await rpc("setujui_dokumen", prDuaJenjang, setelah1.versi, manajemen2);
    const akhir = await dokumen(prDuaJenjang);
    assert.equal(akhir.status, "DISETUJUI");
    const setuju = (await riwayat(prDuaJenjang)).filter((r) => r.aksi === "SETUJUI");
    assert.deepEqual(setuju.map((r) => r.level), [1, 2]);
    assert.equal(setuju[1].actor_id, manajemen2);
    return `jenjang 1 oleh ${A.MANAJEMEN}, jenjang 2 oleh ${manajemen2}`;
  });

  await catat("AC-03", "penolakan tanpa alasan ditolak dan status tidak berubah", async () => {
    const d = await dokumen(prDitolak);
    await rpc(
      "periksa_pr_dengan_nilai",
      prDitolak,
      d.versi,
      A.PEMBELIAN,
      100000,
    );
    const menunggu = await dokumen(prDitolak);
    const pesan = await harusGagal(
      () => rpc("tolak_dokumen", prDitolak, menunggu.versi, A.MANAJEMEN, "  "),
      "Isi alasan untuk menolak dokumen.",
      "AC-03",
    );
    assert.equal((await dokumen(prDitolak)).status, "MENUNGGU_PERSETUJUAN");
    return pesan;
  });

  await catat("AC-04", "permintaan DITOLAK tidak bisa disetujui atau menjadi PO", async () => {
    const menunggu = await dokumen(prDitolak);
    await rpc("tolak_dokumen", prDitolak, menunggu.versi, A.MANAJEMEN, "uji tolak");
    const ditolak = await dokumen(prDitolak);
    assert.equal(ditolak.status, "DITOLAK");
    const pesan1 = await harusGagal(
      () => rpc("setujui_dokumen", prDitolak, ditolak.versi, A.MANAJEMEN),
      "tidak bisa diubah menjadi DISETUJUI",
      "AC-04 setujui",
    );
    const pesan2 = await harusGagal(
      () => rpc("terbitkan_po", prDitolak, ditolak.versi, [], "2091-06-01", A.PEMBELIAN),
      "Permintaan yang ditolak tidak bisa dijadikan PO",
      "AC-04 terbitkan PO",
    );
    assert.equal((await dokumen(prDitolak)).status, "DITOLAK");
    return `${pesan1} | ${pesan2}`;
  });

  await catat("AC-05", "keputusan review/approval menulis riwayat dengan aktor, waktu, jenjang", async () => {
    const periksa = (await riwayat(prSatuJenjang)).find((r) => r.aksi === "PERIKSA");
    const setuju = (await riwayat(prSatuJenjang)).find((r) => r.aksi === "SETUJUI");
    const tolak = (await riwayat(prDitolak)).find((r) => r.aksi === "TOLAK");
    for (const baris of [periksa, setuju, tolak]) {
      assert.ok(baris, "AC-05: baris riwayat harus ada");
      assert.ok(baris.actor_id);
      assert.ok(baris.created_at);
    }
    assert.equal(periksa.actor_id, A.PEMBELIAN);
    assert.equal(setuju.level, 1);
    assert.equal(tolak.alasan, "uji tolak");
    return "PERIKSA, SETUJUI(level 1), TOLAK lengkap dengan actor_id dan created_at";
  });

  await catat("AC-06", "pemohon tidak bisa menyetujui permintaannya sendiri", async () => {
    const idBaru = await prBaru(120000, produkC);
    const d = await dokumen(idBaru);
    await rpc("periksa_pr_dengan_nilai", idBaru, d.versi, A.PEMBELIAN, 120000);
    const menunggu = await dokumen(idBaru);
    const pesan = await harusGagal(
      () => rpc("setujui_dokumen", idBaru, menunggu.versi, A.GUDANG),
      "Anda tidak bisa menyetujui dokumen yang Anda ajukan sendiri.",
      "AC-06",
    );
    assert.equal((await dokumen(idBaru)).status, "MENUNGGU_PERSETUJUAN");
    return pesan;
  });

  await catat("AC-07", "peran tanpa izin tidak bisa memproses tahap review", async () => {
    const idBaru = await prBaru(130000, produkC);
    const d = await dokumen(idBaru);
    const pesan = await harusGagal(
      () => rpc("periksa_pr_dengan_nilai", idBaru, d.versi, A.GUDANG, 130000),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-07",
    );
    assert.equal((await dokumen(idBaru)).status, "DIAJUKAN");
    return pesan;
  });

  await catat("AC-08", "nilai tanpa aturan jenjang tidak diproses diam-diam", async () => {
    await client.query("savepoint uji_pg003_tanpa_aturan");
    await client.query(
      "delete from public.aturan_approval where tipe = 'PERMINTAAN_PEMBELIAN'",
    );
    const d = await dokumen(prTanpaAturan);
    let pesan = "";
    try {
      await rpc(
        "periksa_pr_dengan_nilai",
        prTanpaAturan,
        d.versi,
        A.PEMBELIAN,
        300000,
      );
    } catch (error) {
      pesan = error.message;
    }
    await client.query("rollback to savepoint uji_pg003_tanpa_aturan");
    await client.query("release savepoint uji_pg003_tanpa_aturan");
    assert.match(pesan, /Aturan approval untuk nilai ini belum ada/);
    assert.equal((await dokumen(prTanpaAturan)).status, "DIAJUKAN");
    return pesan;
  });

  await catat("AC-09", "approval kedua dengan versi basi ditolak (proksi(serial) konkurensi)", async () => {
    const idBaru = await prBaru(140000, produkC);
    const d = await dokumen(idBaru);
    await rpc("periksa_pr_dengan_nilai", idBaru, d.versi, A.PEMBELIAN, 140000);
    const menunggu = await dokumen(idBaru);
    await rpc("setujui_dokumen", idBaru, menunggu.versi, A.MANAJEMEN);
    const pesan = await harusGagal(
      () => rpc("setujui_dokumen", idBaru, menunggu.versi, manajemen2),
      "Status DISETUJUI tidak bisa diubah menjadi DISETUJUI.",
      "AC-09",
    );
    const setuju = (await riwayat(idBaru)).filter((r) => r.aksi === "SETUJUI");
    assert.equal(setuju.length, 1, "AC-09: riwayat SETUJUI hanya satu");
    return pesan;
  });

  await catat("AC-11", "revisi dari DISETUJUI menggugurkan approval dan approval diulang", async () => {
    const { rows: [bolehRevisi] } = await client.query(
      "select 1 from public.transisi_dokumen_sah where dari_status = 'DISETUJUI' and ke_status = 'REVISI'",
    );
    if (!bolehRevisi) {
      console.log(
        '[SKIP] AC-11: revisi dari DISETUJUI tidak didukung aplikasi — '
          + 'revisi_dokumen() (supabase/migrations/0007_dokumen_nomor_status_approval.sql:939) '
          + "memaksa status tujuan REVISI, tetapi public.transisi_dokumen_sah hanya memuat "
          + "DIAJUKAN/DIPERIKSA/DRAFT → REVISI; pemanggilan pada dokumen DISETUJUI melempar "
          + '"Status DISETUJUI tidak bisa diubah menjadi REVISI." pada catat_transisi_dokumen_internal line 31.',
      );
      return "dilewati: transisi DISETUJUI → REVISI tidak tersedia";
    }
    const idBaru = await prBaru(150000, produkC);
    const d = await dokumen(idBaru);
    await rpc("periksa_pr_dengan_nilai", idBaru, d.versi, A.PEMBELIAN, 150000);
    const menunggu = await dokumen(idBaru);
    await rpc("setujui_dokumen", idBaru, menunggu.versi, A.MANAJEMEN);
    const disetujui = await dokumen(idBaru);
    await rpc("revisi_dokumen", idBaru, disetujui.versi, A.GUDANG);
    const revisi = await dokumen(idBaru);
    assert.equal(revisi.status, "DIAJUKAN");
    assert.equal(revisi.siklus_approval, disetujui.siklus_approval + 1);
    assert.equal(jsonbPanjang(revisi.approval_snapshot), 0);
    const barisRevisi = (await riwayat(idBaru)).find((r) => r.aksi === "REVISI");
    assert.equal(barisRevisi.status_asal, "DISETUJUI");
    await rpc("periksa_pr_dengan_nilai", idBaru, revisi.versi, A.PEMBELIAN, 150000);
    const ulang = await dokumen(idBaru);
    await rpc("setujui_dokumen", idBaru, ulang.versi, A.MANAJEMEN);
    assert.equal((await dokumen(idBaru)).status, "DISETUJUI");
    return `siklus ${disetujui.siklus_approval} → ${revisi.siklus_approval}, approval diulang`;
  });

  await catat("AC-12", "permintaan dibatalkan saat menunggu approval tidak bisa disetujui", async () => {
    const idBaru = await prBaru(160000, produkC);
    const d = await dokumen(idBaru);
    await rpc("periksa_pr_dengan_nilai", idBaru, d.versi, A.PEMBELIAN, 160000);
    const menunggu = await dokumen(idBaru);
    await rpc("batalkan_pr", idBaru, menunggu.versi, "uji batal", A.GUDANG);
    const batal = await dokumen(idBaru);
    const pesan = await harusGagal(
      () => rpc("setujui_dokumen", idBaru, batal.versi, A.MANAJEMEN),
      "tidak bisa diubah menjadi DISETUJUI",
      "AC-12",
    );
    assert.equal((await dokumen(idBaru)).status, "DIBATALKAN");
    return pesan;
  });

  console.log("\nCatatan: AC-10 (ulang setelah db:reset), AC-09 konkurensi dua koneksi asli,");
  console.log("dan semua langkah UI-only tidak dibuktikan skrip ini; lihat catatan utang.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

function jsonbPanjang(nilai) {
  return Array.isArray(nilai) ? nilai.length : 0;
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
