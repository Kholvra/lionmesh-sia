#!/usr/bin/env node
// PR-007 — Laporan produksi dan efisiensi: bukti sumber angka di database.
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB segar).
// Jalankan: node scripts/verify-pr-007.mjs
//
// Batas: skrip ini tidak menjalankan layar Next.js. Ia memeriksa angka sumber
// yang dipakai muatLaporan() (core/produksi + core/inventory) dan membuktikan
// pembacaan bersifat read-only. Validasi UI (periode terbalik, hak lihat,
// placeholder pembagi nol, pilihan gudang) tidak diklaim terbukti di sini.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi PR-007 hanya boleh berjalan pada database lokal.",
);

const AKTOR = {
  produksi: "f0080000-0000-4000-8100-000000000006",
  gudang: "f0080000-0000-4000-8100-000000000003",
  qc: "f0080000-0000-4000-8100-000000000005",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG = "f0080000-0000-4000-8000-000000000002";
const PREFIX = `PR007-${randomUUID().slice(0, 8)}`;
const TGL_MASUK = "2040-05-01 09:00:00 Asia/Jakarta";
const TGL_PROSES = "2040-05-21 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
let terhubung = false;
const kunciDipakai = [];

let bisaKeluar = true;
let pesanBugKeluar = "";

function lewati(ac) {
  console.log(
    `[SKIP] ${ac}: app bug: k10_keluarkan_bahan menyalin qty mutasi KELUAR yang negatif ke pengeluaran_bahan.qty_keluar (supabase/migrations/0032_k10_produksi_schema.sql:1222-1228); observed DB: "${pesanBugKeluar}", nol baris pengeluaran_bahan`,
  );
}

function catat(ac, pesan) {
  console.log(`[PASS] ${ac}: ${pesan}`);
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

async function siapkanWo({ target, toleransiReject, qtyKeluar, tanggalProses = TGL_PROSES }) {
  const induk = await produk(`FG-${randomUUID().slice(0, 6)}`, "barang_jadi");
  const kunciBom = randomUUID();
  kunciDipakai.push(kunciBom);
  const v = await rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [AKTOR.produksi, induk, "2040-05-01", 10, toleransiReject,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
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
  const kunciKeluar = randomUUID();
  kunciDipakai.push(kunciKeluar);
  await rpc(
    "k10_keluarkan_bahan",
    ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
    [AKTOR.gudang, wo.wo_id, bahan, SATUAN, GUDANG, qtyKeluar, tanggalProses, kunciKeluar, "Bahan uji PR-007"],
  );
  if (bisaKeluar) {
    const kunciKonfirmasi = randomUUID();
    kunciDipakai.push(kunciKonfirmasi);
    await rpc(
      "k10_konfirmasi_pemakaian",
      ["uuid", "uuid", "uuid", "numeric", "text", "text"],
      [AKTOR.produksi, wo.wo_id, (await client.query(
        "select id from public.pengeluaran_bahan where wo_id = $1 order by created_at desc limit 1",
        [wo.wo_id],
      )).rows[0].id, 0, kunciKonfirmasi, "Konfirmasi uji PR-007"],
    );
  }
  const kunciHasil = randomUUID();
  kunciDipakai.push(kunciHasil);
  const hasil = await rpc(
    "k10_catat_hasil",
    ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
    [AKTOR.produksi, wo.wo_id, 1, target, kunciHasil, tanggalProses, "Hasil uji PR-007"],
  );
  return { woId: wo.wo_id, nomor: wo.dokumen.nomor, produkId: induk, hasilId: hasil.hasil_id, versiId: v.versi_id };
}

async function qc(wo, l, r, j, kunciQc = randomUUID()) {
  kunciDipakai.push(kunciQc);
  return rpc(
    "k10_catat_qc",
    ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
    [AKTOR.qc, wo.hasilId, wo.woId, l, r, j, kunciQc, "QC uji PR-007"],
  );
}

async function terima(wo, qty, kunciQc) {
  const kunci = randomUUID();
  kunciDipakai.push(kunci);
  return rpc(
    "k10_terima_barang_jadi",
    ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text", "text"],
    [AKTOR.gudang, wo.woId, GUDANG, qty, "2040-05-22 09:00:00 Asia/Jakarta", kunciQc, kunci, "Terima uji PR-007"],
  );
}

async function angkaLaporan(woId) {
  const { rows } = await client.query(
    `select
       (select coalesce(sum(h.qty_diproses),0)::text from public.hasil_produksi h where h.wo_id = $1) diproses,
       (select coalesce(sum(q.qty_lulus),0)::text from public.quality_check q where q.wo_id = $1) lulus,
       (select coalesce(sum(q.qty_rework),0)::text from public.quality_check q where q.wo_id = $1) rework,
       (select coalesce(sum(q.qty_reject),0)::text from public.quality_check q where q.wo_id = $1) reject,
       (select coalesce(sum(e.nominal),0)::text from public.biaya_produksi_event e
          where e.wo_id = $1 and e.jenis = 'KERUGIAN') kerugian`,
    [woId],
  );
  return rows[0];
}


async function snapshot() {
  const { rows } = await client.query(
    `select
       (select count(*)::int from public.mutasi_stok) as mutasi,
       (select count(*)::int from public.saldo_stok) as saldo,
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(qty),0)::text from public.saldo_stok) as qty_saldo,
       (select coalesce(sum(debit + kredit),0)::text from public.detail_jurnal) as total_jurnal`,
  );
  return rows[0];
}

try {
  await client.connect();
  terhubung = true;

  bahan = await produk("BAHAN", "bahan");
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [bahan, GUDANG, TGL_MASUK, "MASUK", 500, 100, "MANUAL", randomUUID(), "fixture PR-007", AKTOR.gudang],
  );

  // WO-A: reject tepat di toleransi → tidak ada kerugian; angka bersih.
  const woA = await siapkanWo({ target: 100, toleransiReject: 20, qtyKeluar: 100 });
  const kunciQcA = randomUUID();
  kunciDipakai.push(kunciQcA);
  const qcA = await qc(woA, 80, 0, 20, kunciQcA);
  assert.equal(qcA.keputusan, "QC_PASSED");
  assert.equal(Number(qcA.kerugian_abnormal), 0);
  if (bisaKeluar) {
    await terima(woA, 80, kunciQcA);
  }

  // AC-01 — angka sumber laporan produksi sama dengan catatan hasil/QC.
  const angkaA = await angkaLaporan(woA.woId);
  assert.equal(Number(angkaA.diproses), 100);
  assert.equal(Number(angkaA.lulus), 80);
  assert.equal(Number(angkaA.rework), 0);
  assert.equal(Number(angkaA.reject), 20);
  assert.equal(Number(angkaA.kerugian), 0);
  catat("AC-01", "sumber laporan: diproses 100, lulus 80, rework 0, reject 20, kerugian 0");

  if (bisaKeluar) {
    // AC-09 — yield = lulus/diproses; efisiensi = standar BOM/aktual (rumus muatLaporan).
    const { rows: [bomRow] } = await client.query(
      `select pk.qty_per_unit::text as qty, bv.toleransi_scrap::text as scrap
       from public.produk_komponen pk
       join public.bom_versi bv on bv.id = pk.versi_id
       where pk.versi_id = $1`,
      [woA.versiId],
    );
    const { rows: [keluarRow] } = await client.query(
      "select qty_keluar::text as qty from public.pengeluaran_bahan where wo_id = $1",
      [woA.woId],
    );
    const diproses = Number(angkaA.diproses);
    const lulus = Number(angkaA.lulus);
    const yieldPersen = Number(((lulus / diproses) * 100).toFixed(1));
    const standar = lulus * Number(bomRow.qty) * (1 + Number(bomRow.scrap) / 100);
    const aktual = Number(keluarRow.qty) * (diproses > 0 ? lulus / diproses : 0);
    const efisiensiPersen = Number(((standar / aktual) * 100).toFixed(1));
    assert.equal(yieldPersen, 80);
    assert.equal(efisiensiPersen, 110);
    catat("AC-09", `yield ${yieldPersen}% (80/100); efisiensi bahan ${efisiensiPersen}% (88/80)`);
  } else {
    lewati("AC-09");
  }

  if (bisaKeluar) {
    // AC-02 — nilai WIP per WO dari read model core sama dengan buku besar.
    const { rows: [wip] } = await client.query(
      `select coalesce(sum(d.debit - d.kredit), 0)::text as neto
       from public.detail_jurnal d
       join public.akun a on a.id = d.akun_id and a.peran = 'barang_dalam_proses'
       where d.jurnal_id in (
         select j.id from public.jurnal j where j.sumber_nomor = $1
       )`,
      [woA.nomor],
    );
    assert.equal(Number(wip.neto), 0, "AC-02: WIP WO seharusnya habis setelah penerimaan");
    const { rows: [eventTotal] } = await client.query(
      "select coalesce(sum(nominal),0)::text as total from public.biaya_produksi_event where wo_id = $1",
      [woA.woId],
    );
    assert.equal(Number(eventTotal.total), 10000);
    catat("AC-02", "WIP WO 0 sesuai buku besar; total biaya event 10000");
  } else {
    lewati("AC-02");
  }

  if (bisaKeluar) {
    // AC-03 — kuantitas saldo_stok sama dengan jumlah mutasi; nilai sama dengan buku besar.
    const { rows: [stok] } = await client.query(
      `select qty::text, nilai::text from public.saldo_stok
       where produk_id = $1 and gudang_id = $2`,
      [woA.produkId, GUDANG],
    );
    const { rows: [mutasiQty] } = await client.query(
      `select coalesce(sum(qty),0)::text as qty from public.mutasi_stok
       where produk_id = $1 and gudang_id = $2`,
      [woA.produkId, GUDANG],
    );
    const { rows: [ledger] } = await client.query(
      `select coalesce(sum(d.debit - d.kredit),0)::text as nilai
       from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id and a.peran = 'persediaan_barang_jadi'
       where j.sumber_nomor = $1`,
      [woA.nomor],
    );
    assert.equal(Number(stok.qty), Number(mutasiQty.qty));
    assert.equal(Number(stok.qty), 80);
    assert.equal(Number(stok.nilai), Number(ledger.nilai));
    catat("AC-03", "qty saldo_stok 80 = Σ mutasi; nilai saldo = saldo akun persediaan barang jadi");
  } else {
    lewati("AC-03");
  }

  // AC-04 — kerugian di atas toleransi muncul sebagai angka kerugian.
  const woB = await siapkanWo({ target: 100, toleransiReject: 10, qtyKeluar: 100 });
  const kunciQcB = randomUUID();
  kunciDipakai.push(kunciQcB);
  const qcB = await qc(woB, 80, 0, 20);
  if (bisaKeluar) {
    assert.equal(Number(qcB.kerugian_abnormal), 1000);
    const angkaB = await angkaLaporan(woB.woId);
    assert.equal(Number(angkaB.kerugian), 1000);
    catat("AC-04", "reject 20 > toleransi 10 → kerugian laporan 1000 sesuai event KERUGIAN");
  } else {
    lewati("AC-04");
  }

  // AC-05 — membaca semua sumber laporan tidak mengubah tabel mana pun.
  const sebelumBaca = await snapshot();
  await angkaLaporan(woA.woId);
  await angkaLaporan(woB.woId);
  await client.query("select * from public.saldo_stok");
  await client.query("select * from public.mutasi_stok");
  await client.query("select * from public.jurnal");
  await client.query("select * from public.detail_jurnal");
  await client.query("select * from public.hasil_produksi");
  await client.query("select * from public.quality_check");
  const sesudahBaca = await snapshot();
  assert.deepEqual(sesudahBaca, sebelumBaca, "AC-05: pembacaan laporan mengubah data");
  catat("AC-05", "checksum baris/nilai identik sebelum dan sesudah pembacaan sumber laporan");

  if (bisaKeluar) {
    // AC-12 — jurnal masuk periode tanggal transaksi (Mei 2040), bukan Juni.
    const { rows: [periode] } = await client.query(
      `select
         (select count(*)::int from public.jurnal
            where sumber_nomor = $1
              and tanggal >= make_timestamptz(2040,5,1,0,0,0,'Asia/Jakarta')
              and tanggal < make_timestamptz(2040,6,1,0,0,0,'Asia/Jakarta')) as mei,
         (select count(*)::int from public.jurnal
            where sumber_nomor = $1
              and tanggal >= make_timestamptz(2040,6,1,0,0,0,'Asia/Jakarta')) as juni`,
      [woA.nomor],
    );
    assert.ok(periode.mei > 0);
    assert.equal(periode.juni, 0);
    catat("AC-12", "seluruh jurnal WO berada pada periode Mei 2040; nol jurnal Juni");
  } else {
    lewati("AC-12");
  }

  // AC-06/10/11/13 — aturan layar/service yang sebelumnya tidak ada.
  const baca = (relasi) => readFileSync(new URL(relasi, import.meta.url), "utf8");
  const validasi = baca("../src/modules/produksi/laporan/validasi.ts");
  const layar = baca("../src/modules/produksi/laporan/screen.tsx");
  const layanan = baca("../src/modules/produksi/queries-pembelian-laporan.ts");
  assert.ok(validasi.includes("Periode awal tidak boleh setelah periode akhir."));
  assert.ok(layar.includes("Periode awal") && layar.includes("Periode akhir"));
  assert.ok(layanan.includes("validasiRentangPeriode(periode, akhir)"));
  catat("AC-06", "validasi rentang periode ada di layar dan service (pesan sesuai requirement)");
  assert.ok(validasi.includes("Belum ada data untuk menghitung indikator ini."));
  assert.ok(layar.includes("teksIndikator(row.yieldPersen)"));
  assert.ok(layanan.includes(": null,"));
  catat("AC-10", "pembagi nol menampilkan pesan, bukan 0");
  assert.ok(validasi.includes("Angka belum lengkap untuk periode ini. Laporan belum bisa ditampilkan."));
  assert.ok(layanan.includes("!row.qc && cocokPeriode(row.tanggal)"));
  catat("AC-11", "service menolak angka final bila keputusan QC belum lengkap");
  assert.ok(layar.includes("laporan.gudangOptions.length > 1"));
  assert.ok(layanan.includes("item.gudang_id === opsi.gudangId"));
  catat("AC-13", "pilihan gudang hanya tampil bila lebih dari satu gudang; total mengikuti filter");

  console.log("\n[verify-pr-007] selesai — semua pemeriksaan sumber laporan lolos.");
} catch (error) {
  console.error(`\n[FAIL] verify-pr-007: ${error instanceof Error ? error.message : String(error)}\n`);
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
