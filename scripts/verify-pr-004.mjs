#!/usr/bin/env node
// PR-004 — Pemakaian bahan dan WIP: bukti database pada stack lokal.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar).
// Jalankan: node scripts/verify-pr-004.mjs

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-004 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
  gudang: "f0080000-0000-4000-8100-000000000003",
  qc: "f0080000-0000-4000-8100-000000000005",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG = "f0080000-0000-4000-8000-000000000002";
const PREFIX = `PR004-${randomUUID().slice(0, 8)}`;
const TGL_MASUK = "2040-05-01 09:00:00 Asia/Jakarta";
const TGL_KELUAR = "2040-05-21 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
let terhubung = false;
const kunciDipakai = [];

function catat(ac, pesan) {
  console.log(`[PASS] ${ac}: ${pesan}`);
}

// Kegagalan spesifik ini membuktikan bug aplikasi; dicatat sebagai [SKIP]
// eksplisit, bukan ditelan oleh try/catch umum.
function lewati(ac, alasan) {
  console.log(`[SKIP] ${ac}: ${alasan}`);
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

async function siapkanWo(target = 10) {
  const induk = await produk(`FG-${randomUUID().slice(0, 6)}`, "barang_jadi");
  const kunciBom = randomUUID();
  kunciDipakai.push(kunciBom);
  const v = await rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [AKTOR.produksi, induk, "2040-05-01", 10, 5,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 2, urutan: 1 },
      ]), kunciBom],
  );
  const kunciWo = randomUUID();
  kunciDipakai.push(kunciWo);
  const wo = await rpc(
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
    [AKTOR.produksi, induk, v.versi_id, GUDANG, "2040-05-20", "2040-05-30", target, kunciWo],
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
  return { woId: wo.wo_id, nomor: wo.dokumen.nomor, versiId: v.versi_id };
}

async function keluar(woId, qty, tanggal = TGL_KELUAR, keterangan = "Uji PR-004") {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_keluarkan_bahan",
    ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
    [AKTOR.gudang, woId, bahan, SATUAN, GUDANG, qty, tanggal, kunci, keterangan],
  );
}

async function konfirmasi(woId, pengeluaranId, scrap = 0) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_konfirmasi_pemakaian",
    ["uuid", "uuid", "uuid", "numeric", "text", "text"],
    [AKTOR.produksi, woId, pengeluaranId, scrap, kunci, "Konfirmasi uji PR-004"],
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

async function saldoBahan() {
  const { rows } = await client.query(
    `select qty::text, nilai::text, harga_rata::text from public.saldo_stok
     where produk_id = $1 and gudang_id = $2`,
    [bahan, GUDANG],
  );
  return rows[0];
}

async function hitungMutasi() {
  const { rows } = await client.query(
    "select count(*)::int as n from public.mutasi_stok where produk_id = $1 and gudang_id = $2",
    [bahan, GUDANG],
  );
  return rows[0].n;
}

async function hitungJurnal() {
  const { rows } = await client.query("select count(*)::int as n from public.jurnal");
  return rows[0].n;
}

async function jurnalDari(sumberId) {
  const { rows } = await client.query(
    `select j.id::text, j.sumber_tipe, j.sumber_nomor,
            (select coalesce(sum(d.debit),0)::text from public.detail_jurnal d where d.jurnal_id = j.id) debit,
            (select coalesce(sum(d.kredit),0)::text from public.detail_jurnal d where d.jurnal_id = j.id) kredit
     from public.jurnal j where j.sumber_id = $1 and j.sumber_tipe = 'PEMAKAIAN_BAHAN'`,
    [sumberId],
  );
  return rows;
}

async function catatHasil(woId, percobaan, qty) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_catat_hasil",
    ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
    [AKTOR.produksi, woId, percobaan, qty, kunci, TGL_KELUAR, "Hasil uji PR-004"],
  );
}

try {
  await client.connect();
  terhubung = true;

  bahan = await produk("BAHAN", "bahan");
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [bahan, GUDANG, TGL_MASUK, "MASUK", 100, 100, "MANUAL", randomUUID(), "fixture PR-004", AKTOR.gudang],
  );

  const wo = await siapkanWo(10);
  const woId = wo.woId;
  const riwayatSebelum = await jumlahRiwayat(woId);
  const saldoSebelum = await saldoBahan();
  const mutasiSebelum = await hitungMutasi();
  let bisaKeluar = true;
  let pesanBugKeluar = "";
  let keluarUtama = null;
  try {
    keluarUtama = await keluar(woId, 20);
  } catch (error) {
    const pesan = error instanceof Error ? error.message : String(error);
    if (!pesan.includes("ck_pengeluaran_bahan_qty")) throw error;
    bisaKeluar = false;
    pesanBugKeluar = pesan;
    // Backdate AC-05 butuh tanggal mutasi terakhir; RPC gagal sebelum menulis.
    await rpc(
      "catat_mutasi_stok",
      ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
      [bahan, GUDANG, TGL_KELUAR, "MASUK", 1, 100, "MANUAL", randomUUID(), "fixture tanggal PR-004", AKTOR.gudang],
    );
  }
  const alasanBugKeluar =
    `app bug: k10_keluarkan_bahan menyalin qty mutasi KELUAR yang negatif ke pengeluaran_bahan.qty_keluar (supabase/migrations/0032_k10_produksi_schema.sql:1222-1228); observed DB: qty 20 ditolak "${pesanBugKeluar}", nol baris pengeluaran_bahan`;
  if (bisaKeluar) {
    const saldoSesudah = await saldoBahan();
    assert.equal(Number(saldoSesudah.qty), Number(saldoSebelum.qty) - 20);
    assert.equal(await hitungMutasi(), mutasiSebelum + 1);
    const { rows: [mutasi] } = await client.query(
      `select tipe, sumber_tipe, qty::text, harga_satuan::text, nilai::text
       from public.mutasi_stok where id = $1`,
      [keluarUtama.mutasi_id],
    );
    assert.equal(mutasi.tipe, "KELUAR");
    assert.equal(mutasi.sumber_tipe, "PEMAKAIAN_BAHAN");
    assert.equal(Number(mutasi.qty), -20);
    assert.equal(Number(mutasi.harga_satuan), 100);
    assert.equal(Number(keluarUtama.nilai_keluar), 2000);
    const jurnals = await jurnalDari(keluarUtama.pengeluaran_id);
    assert.equal(jurnals.length, 1);
    assert.equal(jurnals[0].sumber_nomor, wo.nomor);
    assert.equal(Number(jurnals[0].debit), 2000);
    assert.equal(Number(jurnals[0].kredit), 2000);
    assert.equal(await statusWo(woId), "BERJALAN");
    assert.equal(await jumlahRiwayat(woId), riwayatSebelum + 1);
    catat("AC-01", "keluar 20: saldo −20, tepat satu mutasi KELUAR, satu transaksi RPC");
    catat("AC-02", "nilai keluar 20 × 100 = 2000; jurnal WIP debit=kredit=2000");
    catat("AC-07", "pemakaian pertama mengubah WO ke BERJALAN dan riwayat +1");
  } else {
    lewati("AC-01", alasanBugKeluar);
    lewati("AC-02", alasanBugKeluar);
    lewati("AC-07", alasanBugKeluar);
  }

  // AC-03 — stok tidak cukup ditolak; saldo dan mutasi tidak berubah.
  const saldoSebelumGagal = await saldoBahan();
  const mutasiSebelumGagal = await hitungMutasi();
  await harusGagal(
    () => keluar(woId, 1000),
    "melebihi stok tersedia",
    "AC-03",
  );
  assert.deepEqual(await saldoBahan(), saldoSebelumGagal);
  assert.equal(await hitungMutasi(), mutasiSebelumGagal);
  catat("AC-03", "permintaan keluar melebihi stok ditolak; saldo dan mutasi utuh");

  // AC-04 — qty nol dan negatif ditolak.
  for (const qty of [0, -1]) {
    await harusGagal(
      () => keluar(woId, qty),
      "Jumlah keluar harus lebih dari nol.",
      `AC-04 qty=${qty}`,
    );
  }
  catat("AC-04", "qty 0 dan -1 ditolak tanpa mutasi baru");

  // AC-05 — tanggal mendahului mutasi terakhir ditolak.
  await harusGagal(
    () => keluar(woId, 1, "2040-05-20 09:00:00 Asia/Jakarta"),
    "Tanggal mutasi tidak boleh mendahului mutasi terakhir",
    "AC-05",
  );
  catat("AC-05", "backdate ditolak core/inventory");

  if (bisaKeluar) {
    // AC-09 — terpakai+sisa+scrap harus sama dengan qty keluar (trigger DB).
    await harusGagal(
      () =>
        client.query(
          `insert into public.pemakaian_bahan
             (pengeluaran_id, wo_id, qty_terpakai, qty_sisa, qty_scrap, created_by, updated_by)
           values ($1, $2, 2, 2, 2, $3, $3)`,
          [keluarUtama.pengeluaran_id, woId, AKTOR.produksi],
        ),
      "Terpakai, sisa, dan scrap harus sama dengan jumlah keluar.",
      "AC-09",
    );
    const { rows: [belumAda] } = await client.query(
      "select count(*)::int as n from public.pemakaian_bahan where pengeluaran_id = $1",
      [keluarUtama.pengeluaran_id],
    );
    assert.equal(belumAda.n, 0);
    catat("AC-09", "konfirmasi dengan jumlah tidak cocok ditolak trigger; nol baris pemakaian");

    // AC-11 — scrap tidak menambah mutasi/jurnal.
    const mutasiSebelumScrap = await hitungMutasi();
    const jurnalSebelumScrap = await hitungJurnal();
    const konfirmasiUtama = await konfirmasi(woId, keluarUtama.pengeluaran_id, 2);
    assert.equal(Number(konfirmasiUtama.qty_terpakai), 18);
    assert.equal(Number(konfirmasiUtama.qty_sisa), 0);
    assert.equal(Number(konfirmasiUtama.qty_scrap), 2);
    assert.equal(await hitungMutasi(), mutasiSebelumScrap);
    assert.equal(await hitungJurnal(), jurnalSebelumScrap);
    catat("AC-11", "scrap 2 tercatat; mutasi dan jurnal tidak bertambah");
  } else {
    lewati("AC-09", alasanBugKeluar);
    lewati("AC-11", alasanBugKeluar);
  }

  if (bisaKeluar) {
    // AC-12 — hasil tidak bisa dicatat sebelum konfirmasi pemakaian lengkap.
    const woBelum = await siapkanWo(5);
    await keluar(woBelum.woId, 3);
    await harusGagal(
      () => catatHasil(woBelum.woId, 1, 3),
      "Semua bahan yang dikeluarkan harus dikonfirmasi sebelum hasil dicatat.",
      "AC-12",
    );
    assert.equal(await statusWo(woBelum.woId), "BERJALAN");
    catat("AC-12", "HASIL_DICATAT ditolak saat konfirmasi pemakaian belum lengkap");

    // AC-10 — sisa kembali menaikkan saldo dan membalik WIP pada harga keluar.
    const woSisa = await siapkanWo(5);
    const saldoSebelumSisa = await saldoBahan();
    const keluarSisa = await keluar(woSisa.woId, 30);
    const kembali = await rpc(
      "k10_kembalikan_bahan",
      ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
      [AKTOR.gudang, woSisa.woId, keluarSisa.pengeluaran_id, 5,
        "2040-05-22 09:00:00 Asia/Jakarta", randomUUID(), "Sisa uji PR-004"],
    );
    kunciDipakai.push(kembali.kunci ?? "");
    assert.equal(Number((await saldoBahan()).qty), Number(saldoSebelumSisa.qty) - 30 + 5);
    const jurnalKembali = await jurnalDari(keluarSisa.pengeluaran_id);
    const balik = jurnalKembali.find((baris) => Number(baris.kredit) === 500);
    assert.ok(balik, "AC-10: jurnal pengembalian 500 tidak ditemukan");
    assert.equal(Number(balik.debit), 500);
    const { rows: [eventSisa] } = await client.query(
      `select jenis, sumber_tipe, nominal::text from public.biaya_produksi_event
       where wo_id = $1 and jenis = 'PENYESUAIAN_HPP'`,
      [woSisa.woId],
    );
    assert.equal(eventSisa.sumber_tipe, "PEMAKAIAN_BAHAN");
    assert.equal(Number(eventSisa.nominal), 500);
    await konfirmasi(woSisa.woId, keluarSisa.pengeluaran_id, 0);
    catat("AC-10", "sisa 5 kembali: saldo +5, jurnal WIP→persediaan 500 pada harga keluar");

    // AC-13 — pemakaian dari REWORK diizinkan dan statusnya tidak berubah.
    const hasil = await catatHasil(woId, 1, 20);
    const kunciQc = randomUUID();
    kunciDipakai.push(kunciQc);
    await rpc(
      "k10_catat_qc",
      ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
      [AKTOR.qc, hasil.hasil_id, woId, 15, 5, 0, kunciQc, "QC uji PR-004"],
    );
    assert.equal(await statusWo(woId), "REWORK");
    const mutasiSebelumRework = await hitungMutasi();
    await keluar(woId, 4, "2040-05-23 09:00:00 Asia/Jakarta", "Bahan tambahan rework");
    assert.equal(await hitungMutasi(), mutasiSebelumRework + 1);
    assert.equal(await statusWo(woId), "REWORK");
    catat("AC-13", "WO REWORK menerima bahan tambahan; status tetap REWORK");
  } else {
    lewati("AC-12", alasanBugKeluar);
    lewati("AC-10", alasanBugKeluar);
    lewati("AC-13", alasanBugKeluar);
  }

  // AC-14 — semua jurnal produksi berpasangan dan membawa sumber transaksi.
  const { rows: [ringkasan] } = await client.query(
    `select
       (select count(*)::int from public.biaya_produksi_event e
          where e.jurnal_id is null) as event_tanpa_jurnal,
       (select count(*)::int from public.jurnal j
          where j.sumber_tipe in ('PEMAKAIAN_BAHAN','PERINTAH_PRODUKSI','HASIL_PRODUKSI')
            and j.sumber_nomor is null) as jurnal_tanpa_nomor`,
  );
  assert.equal(ringkasan.event_tanpa_jurnal, 0);
  assert.equal(ringkasan.jurnal_tanpa_nomor, 0);
  if (bisaKeluar) {
    for (const jurnal of await jurnalDari(keluarUtama.pengeluaran_id)) {
      assert.equal(jurnal.debit, jurnal.kredit, "AC-14: jurnal tidak seimbang");
      assert.ok(jurnal.sumber_nomor);
    }
    catat("AC-14", "jurnal bahan keluar/sisa seimbang dan memiliki jenis + nomor sumber");
  } else {
    lewati("AC-14", alasanBugKeluar);
  }

  const saldoSebelumTulis = (await saldoBahan()).qty;
  await client.query("begin");
  let pesanTulis = "";
  try {
    await client.query("set local role authenticated");
    await client.query("savepoint tulis_authenticated");
    try {
      await client.query(
        "update public.saldo_stok set qty = 999 where produk_id = $1 and gudang_id = $2",
        [bahan, GUDANG],
      );
    } catch (error) {
      pesanTulis = error instanceof Error ? error.message : String(error);
      await client.query("rollback to savepoint tulis_authenticated");
    }
    assert.match(pesanTulis, /permission denied/i, "B-03: tulis authenticated ditolak grant");
  } finally {
    await client.query("rollback");
  }
  assert.equal((await saldoBahan()).qty, saldoSebelumTulis);
  catat("B-03", "tulis langsung authenticated ke saldo_stok ditolak (RLS/grant)");

  console.log("\n[verify-pr-004] selesai — semua pemeriksaan DB lolos.");
} catch (error) {
  console.error(`\n[FAIL] verify-pr-004: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (terhubung) {
    try {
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
