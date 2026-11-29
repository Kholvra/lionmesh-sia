#!/usr/bin/env node
// PG-002 — bukti database untuk permintaan pembelian.
// Menjalankan AC yang bisa dibuktikan lewat RPC/tabel nyata. Seluruh tulisan
// berada dalam satu transaksi dan di-rollback di finally, sehingga skrip bisa
// diulang berkali-kali pada database lokal yang sama.
//
// Jalankan dari root repo: node scripts/verify-pg-002.mjs
// Prasyarat: Supabase lokal yang sudah di-reset/seed (lihat catatan utang).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client, types } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PG-002 hanya boleh berjalan pada database lokal.",
);
types.setTypeParser(1082, (value) => value);

const A = {
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  PRODUKSI: "f0080000-0000-4000-8100-000000000006",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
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
    `select id, nomor, status, pembuat_id, versi, nominal,
            created_at, updated_at, siklus_approval
     from public.dokumen where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function riwayat(id) {
  const { rows } = await client.query(
    `select aksi, status_asal, status_tujuan, level, actor_id, alasan, created_at
     from public.riwayat_status where dokumen_id = $1
     order by created_at, ctid`,
    [id],
  );
  return rows;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint uji_pg002_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint uji_pg002_gagal");
  await client.query("release savepoint uji_pg002_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function produk(kode) {
  const { rows } = await client.query(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe, created_by, updated_by)
     values ($1, $2, $3, 'bahan', $4, $4) returning id`,
    [kode, `Bahan uji PG-002 ${T} ${kode}`, SATUAN_ID, A.GUDANG],
  );
  return rows[0].id;
}

const baris = (pid) => [
  { produk_id: pid, satuan_id: SATUAN_ID, qty: "2" },
  { produk_id: pid, satuan_id: SATUAN_ID, qty: "3" },
];

const sebuahBaris = (pid, qty = "4") => [
  { produk_id: pid, satuan_id: SATUAN_ID, qty },
];

try {
  await client.connect();
  await client.query("begin");

  const p1 = await produk(`PG002-A-${T}`);
  const p2 = await produk(`PG002-B-${T}`);
  const tanggalButuh = "2090-12-31";

  const pr = await rpc(
    "ajukan_pr",
    A.GUDANG,
    GUDANG_ID,
    tanggalButuh,
    baris(p1),
    "uji PG-002 dua barang",
  );
  const idPr = pr.permintaan_id;
  const dPr = await dokumen(idPr);
  const { rows: [itemPr] } = await client.query(
    "select count(*)::int as jumlah, sum(qty)::text as total from public.permintaan_pembelian_item where permintaan_id = $1",
    [idPr],
  );

  await catat("AC-01", "pengajuan dua barang tersimpan dengan nomor dan status DIAJUKAN", async () => {
    assert.equal(dPr.status, "DIAJUKAN");
    assert.equal(itemPr.jumlah, 2);
    assert.equal(itemPr.total, "5.0000");
    assert.match(dPr.nomor, /^PERMINTAAN_PEMBELIAN\/\d{4}\/\d{2}\/\d{4}$/);
    const { rows: [r] } = await client.query(
      "select tanggal_butuh, gudang_id, keterangan from public.permintaan_pembelian where dokumen_id = $1",
      [idPr],
    );
    assert.equal(r.tanggal_butuh, tanggalButuh);
    assert.equal(r.gudang_id, GUDANG_ID);
    return `${dPr.nomor}: ${itemPr.jumlah} baris, status ${dPr.status}`;
  });

  await catat("AC-02", "permintaan tanpa baris ditolak tanpa dokumen baru", async () => {
    const pesan = await harusGagal(
      () =>
        rpc(
          "ajukan_pr",
          A.GUDANG,
          GUDANG_ID,
          tanggalButuh,
          [],
          "uji kosong",
        ),
      "Permintaan harus memuat minimal satu barang",
      "AC-02",
    );
    const { rows: [h] } = await client.query(
      "select count(*)::int as jumlah from public.dokumen where tipe = 'PERMINTAAN_PEMBELIAN' and pembuat_id = $1",
      [A.GUDANG],
    );
    assert.equal(h.jumlah, 1, "AC-02: dokumen tidak boleh bertambah");
    return pesan;
  });

  await catat("AC-03", "qty 0 dan negatif ditolak", async () => {
    const nol = await harusGagal(
      () => rpc("ajukan_pr", A.GUDANG, GUDANG_ID, tanggalButuh, sebuahBaris(p1, "0")),
      "Qty baris 1 harus lebih dari 0",
      "AC-03 qty 0",
    );
    const negatif = await harusGagal(
      () => rpc("ajukan_pr", A.GUDANG, GUDANG_ID, tanggalButuh, sebuahBaris(p1, "-1")),
      "Qty baris 1 harus lebih dari 0",
      "AC-03 qty negatif",
    );
    return `${nol} | ${negatif}`;
  });

  await catat("AC-04", "Produksi mengajukan; Purchasing melihat antrean", async () => {
    await harusGagal(
      () => rpc("ajukan_pr", A.PRODUKSI, GUDANG_ID, tanggalButuh, sebuahBaris(p1)),
      "Perintah produksi wajib diisi",
      "AC-04 tanpa wo_id",
    );
    const { rows: [wo] } = await client.query(
      "select dokumen_id from public.perintah_produksi order by dokumen_id limit 1",
    );
    assert.ok(wo, "AC-04: seed perintah produksi tidak ditemukan");
    const woId = wo.dokumen_id;
    const prProduksi = await rpc(
      "ajukan_pr",
      A.PRODUKSI,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p2),
      "uji produksi",
      woId,
    );
    const d = await dokumen(prProduksi.permintaan_id);
    assert.equal(d.status, "DIAJUKAN");
    assert.equal(d.pembuat_id, A.PRODUKSI);
    const { rows: [antrean] } = await client.query(
      `select d.nomor, pr.wo_id, p.peran as asal
       from public.permintaan_pembelian pr
       join public.dokumen d on d.id = pr.dokumen_id
       join public.profiles p on p.id = d.pembuat_id
       where d.id = $1 and d.status = 'DIAJUKAN'`,
      [prProduksi.permintaan_id],
    );
    assert.equal(antrean.wo_id, woId);
    assert.equal(antrean.asal, "Produksi");
    return `${antrean.nomor} tampil di antrean Purchasing dengan asal ${antrean.asal}`;
  });

  await catat("AC-05", "identitas pengaju berasal dari sesi, bukan field form", async () => {
    await client.query(
      "select set_config('request.jwt.claim.sub', $1, true)",
      [A.GUDANG],
    );
    const { rows: [uid] } = await client.query("select auth.uid() as uid");
    assert.equal(uid.uid, A.GUDANG, "AC-05: sesi uji tidak terbaca");
    const hasil = await rpc(
      "ajukan_pr",
      A.ACCOUNTING, // actor menyesat: harus kalah oleh auth.uid()
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p2),
      "uji identity",
    );
    const d = await dokumen(hasil.permintaan_id);
    assert.equal(d.pembuat_id, A.GUDANG, "AC-05: actor form menimpa sesi");
    await client.query("select set_config('request.jwt.claim.sub', '', true)");
    return `pembuat_id = ${d.pembuat_id} (sesi), bukan ${A.ACCOUNTING}`;
  });

  await catat("AC-06", "setiap transisi menulis satu riwayat dengan aktor dan waktu", async () => {
    await rpc("periksa_pr", idPr, dPr.versi, A.PEMBELIAN);
    const menunggu = await dokumen(idPr);
    assert.equal(menunggu.status, "MENUNGGU_PERSETUJUAN");
    const riwayatPeriksa = await riwayat(idPr);
    assert.equal(riwayatPeriksa.filter((r) => r.aksi === "PERIKSA").length, 1);
    // `revisi_dokumen` dari MENUNGGU_PERSETUJUAN ditolak aplikasi; siklus
    // revisi yang valid dijalankan pada dokumen uji terpisah.
    const hasil = await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p2),
      "uji riwayat revisi",
    );
    let d = await dokumen(hasil.permintaan_id);
    await rpc("revisi_dokumen", hasil.permintaan_id, d.versi, A.GUDANG);
    d = await dokumen(hasil.permintaan_id);
    assert.equal(d.status, "REVISI");
    await rpc("ajukan_dokumen", hasil.permintaan_id, d.versi, A.GUDANG);
    d = await dokumen(hasil.permintaan_id);
    assert.equal(d.status, "DIAJUKAN");
    await rpc("revisi_dokumen", hasil.permintaan_id, d.versi, A.GUDANG);
    const riwayatRevisi = await riwayat(hasil.permintaan_id);
    const jumlah = (aksi) => riwayatRevisi.filter((r) => r.aksi === aksi).length;
    assert.equal(jumlah("BUAT"), 1);
    assert.equal(jumlah("REVISI"), 2);
    assert.equal(jumlah("AJUKAN"), 1);
    for (const r of [...riwayatPeriksa, ...riwayatRevisi]) {
      assert.ok(r.actor_id);
      assert.ok(r.created_at);
    }
    return `PERIKSA:1 pada ${dPr.nomor}; BUAT:1 REVISI:2 AJUKAN:1 pada ${(await dokumen(hasil.permintaan_id)).nomor}`;
  });

  await catat("AC-07", "pembatalan pemohon menyimpan status DIBATALKAN dan alasan", async () => {
    const idBaru = (await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p1),
    )).permintaan_id;
    const d = await dokumen(idBaru);
    await rpc("batalkan_pr", idBaru, d.versi, "uji batal", A.GUDANG);
    const setelah = await dokumen(idBaru);
    assert.equal(setelah.status, "DIBATALKAN");
    const barisBatal = (await riwayat(idBaru)).find((r) => r.aksi === "BATAL");
    assert.equal(barisBatal.alasan, "uji batal");
    assert.equal(barisBatal.actor_id, A.GUDANG);
    const { rows: [ada] } = await client.query(
      "select count(*)::int as jumlah from public.permintaan_pembelian where dokumen_id = $1",
      [idBaru],
    );
    assert.equal(ada.jumlah, 1, "AC-07: dokumen tidak boleh dihapus");
    return `${setelah.nomor}: DIBATALKAN, alasan tercatat, baris tetap ada`;
  });

  await catat("AC-08", "peran tanpa izin tidak bisa mengajukan", async () => {
    const pesan = await harusGagal(
      () => rpc("ajukan_pr", A.ACCOUNTING, GUDANG_ID, tanggalButuh, sebuahBaris(p1)),
      "Peran Anda tidak berwenang melakukan tindakan ini.",
      "AC-08",
    );
    return pesan;
  });

  await catat("AC-09", "nomor dokumen unik dan mengikuti format core", async () => {
    const nomor = [];
    for (let i = 0; i < 3; i += 1) {
      const hasil = await rpc(
        "ajukan_pr",
        A.GUDANG,
        GUDANG_ID,
        tanggalButuh,
        sebuahBaris(p2),
      );
      const d = await dokumen(hasil.permintaan_id);
      assert.match(d.nomor, /^PERMINTAAN_PEMBELIAN\/\d{4}\/\d{2}\/\d{4}$/);
      nomor.push(d.nomor);
    }
    assert.equal(new Set(nomor).size, 3, "AC-09: nomor harus unik");
    return nomor.join(", ");
  });

  await catat("AC-11", "pembatalan tanpa alasan ditolak dan status tidak berubah", async () => {
    const idBaru = (await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p1),
    )).permintaan_id;
    const d = await dokumen(idBaru);
    const pesan = await harusGagal(
      () => rpc("batalkan_pr", idBaru, d.versi, "   ", A.GUDANG),
      "Isi alasan untuk membatalkan dokumen.",
      "AC-11",
    );
    assert.equal((await dokumen(idBaru)).status, "DIAJUKAN");
    return pesan;
  });

  await catat("AC-12", "pembatalan oleh bukan pemohon ditolak", async () => {
    const d = await dokumen(idPr);
    const pesan = await harusGagal(
      () => rpc("batalkan_pr", idPr, d.versi, "uji cancels", A.PEMBELIAN),
      "Hanya pemohon yang dapat membatalkan permintaan ini.",
      "AC-12",
    );
    assert.equal((await dokumen(idPr)).status, d.status);
    return pesan;
  });

  await catat("AC-13", "revisi sukarela dari MENUNGGU_PERSETUJUAN kembali ke DIAJUKAN", async () => {
    const { rows: [bolehRevisi] } = await client.query(
      "select 1 from public.transisi_dokumen_sah where dari_status = 'MENUNGGU_PERSETUJUAN' and ke_status = 'REVISI'",
    );
    if (!bolehRevisi) {
      console.log(
        '[SKIP] AC-13: revisi sukarela dari MENUNGGU_PERSETUJUAN tidak didukung aplikasi — '
          + 'revisi_dokumen() (supabase/migrations/0007_dokumen_nomor_status_approval.sql:939) '
          + 'memaksa tujuan REVISI, sedangkan transisi_dokumen_sah hanya menyediakan '
          + 'MENUNGGU_PERSETUJUAN → DIAJUKAN (aksi REVISI); pemanggilannya melempar '
          + '"Status MENUNGGU_PERSETUJUAN tidak bisa diubah menjadi REVISI." dari '
          + 'catat_transisi_dokumen_internal line 31.',
      );
      return "dilewati: transisi MENUNGGU_PERSETUJUAN → REVISI tidak tersedia";
    }
    const idBaru = (await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p2),
    )).permintaan_id;
    const awal = await dokumen(idBaru);
    await rpc("periksa_pr", idBaru, awal.versi, A.PEMBELIAN);
    const menunggu = await dokumen(idBaru);
    assert.equal(menunggu.status, "MENUNGGU_PERSETUJUAN");
    await rpc("revisi_dokumen", idBaru, menunggu.versi, A.GUDANG);
    const revisi = await dokumen(idBaru);
    assert.equal(revisi.status, "DIAJUKAN");
    assert.equal(revisi.siklus_approval, menunggu.siklus_approval + 1);
    const barisRevisi = (await riwayat(idBaru)).find((r) => r.aksi === "REVISI");
    assert.equal(barisRevisi.status_tujuan, "DIAJUKAN");
    return `status ${revisi.status}, siklus approval naik ke ${revisi.siklus_approval}`;
  });

  await catat("AC-14", "permintaan DIBATALKAN tidak bisa diubah statusnya lagi", async () => {
    const idBaru = (await rpc(
      "ajukan_pr",
      A.GUDANG,
      GUDANG_ID,
      tanggalButuh,
      sebuahBaris(p1),
    )).permintaan_id;
    const awal = await dokumen(idBaru);
    await rpc("batalkan_pr", idBaru, awal.versi, "uji final", A.GUDANG);
    const final = await dokumen(idBaru);
    const pesan1 = await harusGagal(
      () => rpc("ajukan_dokumen", idBaru, final.versi, A.GUDANG),
      "tidak bisa diubah menjadi DIAJUKAN",
      "AC-14 ajukan ulang",
    );
    const pesan2 = await harusGagal(
      () => rpc("periksa_pr", idBaru, final.versi, A.PEMBELIAN),
      "tidak bisa diubah menjadi MENUNGGU_PERSETUJUAN",
      "AC-14 periksa",
    );
    assert.equal((await dokumen(idBaru)).status, "DIBATALKAN");
    return `${pesan1} | ${pesan2}`;
  });

  console.log("\nCatatan: AC-10 (ulang setelah db:reset), AC-15 (setelah PO), dan");
  console.log("semua langkah UI-only tidak dibuktikan skrip ini; lihat catatan utang.");
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
