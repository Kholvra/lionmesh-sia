#!/usr/bin/env node
// INT-001 — jurnal gabungan konsisten lintas empat siklus (AC-01 … AC-14).
//
// Prasyarat: pnpm db:reset && pnpm db:seed (atau db:seed:local), DB lokal.
// Jalankan: node scripts/verify-int-001.mjs
//
// Rantai uji memakai RPC yang sama dengan skrip siklus:
//   PD-008  : stok + surat jalan + faktur, jurnal HPP/penjualan via post_journal
//   PG-009  : PR → PO → penerimaan → QC → invoice sah → pembayaran pemasok
//   PR-007  : BOM → SPK → pemakaian bahan → hasil/QC → terima → TKL/overhead → HPP
//             (PR-007 mengakses PR-006 secara transitif)
//   GJ-007  : draft payroll → periksa → akrual via gj007_akrual_payroll →
//             transfer → jurnal pembayaran via post_journal
//
// Semua tulisan (fixture/binatang dan jurnal) berada dalam SATU transaksi dan
// di-rollback di finally: skrip bisa dijalankan ulang tanpa db:reset. Rantai
// dijalankan dua kali di dalam transaksi; savepoint memisahkan kedua run agar
// AC-09 dapat membandingkan jumlah dan total tanpa bergantung pada UUID acak.
// Ringkasan mesin: baris `RINGKASAN_INT001 {...}` (jumlah dan total jurnal).
//
// Batas: tidak menjalankan layar Next.js. C-009 dibaca lewat fungsi core
// (`src/core/ledger/report.ts`) atas baris ledger yang sama dengan kueri
// laporan, bukan lewat tabel modul. Tidak ada tulisan langsung ke tabel jurnal.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { muatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi INT-001 hanya boleh berjalan pada database lokal.",
);

const A = {
  PENJUALAN: "f0080000-0000-4000-8100-000000000001",
  GUDANG: "f0080000-0000-4000-8100-000000000003",
  PEMBELIAN: "f0080000-0000-4000-8100-000000000004",
  QC: "f0080000-0000-4000-8100-000000000005",
  PRODUKSI: "f0080000-0000-4000-8100-000000000006",
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
  FINANCE: "f0080000-0000-4000-8100-000000000008",
  MANAJEMEN: "f0080000-0000-4000-8100-000000000009",
  DIREKSI: "f0080000-0000-4000-8100-000000000010",
  HR: "f0080000-0000-4000-8100-000000000011",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG_UTAMA = "f0080000-0000-4000-8000-000000000002";
const KARYAWAN_ADMIN = "f0160000-0000-4000-8300-000000000003"; // Rina, NON_PRODUKSI
const KARYAWAN_PRODUKSI = "f0160000-0000-4000-8300-000000000001"; // Agus, PRODUKSI
const PERIODE = { tahun: 2041, bulan: 5 };
const TANGGAL = "2041-05-15 09:00:00 Asia/Jakarta";
const TGL_INV_1 = "2041-01-15";
const TGL_INV_2 = "2041-02-15";
const TGL_BAYAR = "2041-05-16";
const TGL_PRODUKSI = "2041-05-21 09:00:00 Asia/Jakarta";
const TGL_TERIMA = "2041-05-22 09:00:00 Asia/Jakarta";
const TGL_PAYROLL = "2041-05-25";
const KUNCI_PERIODE = { tahun: 2098, bulan: 6 }; // sengaja di luar rantai uji

const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const muatModul = (nama) =>
  muatTs(`../src/core/ledger/${nama}.ts`, (spesifikasi) => {
    if (spesifikasi.endsWith("/money.ts")) return muatModul("money");
    if (spesifikasi.endsWith("/rules.ts")) return muatModul("rules");
    if (spesifikasi.endsWith("/report-types.ts")) return {}; // type-only
    throw new Error(`Impor core tak terduga: ${spesifikasi}`);
  }, import.meta.url);
const coreLaporan = muatModul("report");
const money = muatModul("money");
const uangKeCents = (nilai) => money.moneyToCents(String(nilai));
const uang = (nilai) => Number(Number(nilai ?? 0).toFixed(2));

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

async function rpc(fn, types, args) {
  const values = args.map((arg, i) => {
    const tipe = String(types[i] ?? "").toLowerCase();
    if ((tipe === "json" || tipe === "jsonb") && arg !== null && typeof arg === "object") {
      return JSON.stringify(arg);
    }
    return arg;
  });
  const placeholders = args
    .map((_, i) => `$${i + 1}::${types[i]}`)
    .join(", ");
  const { rows } = await client.query(
    `select public.${fn}(${placeholders}) as hasil`,
    values,
  );
  return rows[0].hasil;
}

async function dokumen(id) {
  return qa(
    "select id, nomor, status, versi from public.dokumen where id = $1",
    [id],
  );
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint int001_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint int001_gagal");
  await client.query("release savepoint int001_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

/** auth.uid() dipakai RPC GJ-007; sesi nyata dibuat agar current_peran() valid. */
async function denganSesi(actorId, jalankan) {
  await client.query("savepoint int001_sesi");
  let hasil;
  let galat;
  try {
    const sesi = randomUUID();
    await client.query(
      `insert into auth.sessions (id, user_id, created_at, updated_at)
       values ($1, $2, now(), now())`,
      [sesi, actorId],
    );
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: actorId, session_id: sesi, role: "authenticated" }),
    ]);
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [
      actorId,
    ]);
    await client.query(
      "select set_config('request.jwt.claim.role', 'authenticated', true)",
    );
    await client.query("set local role authenticated");
    hasil = await jalankan();
  } catch (error) {
    galat = error;
  }
  if (galat) {
    await client.query("rollback to savepoint int001_sesi");
    await client.query("reset role");
    await client.query("release savepoint int001_sesi");
    throw galat;
  }
  await client.query("reset role");
  await client.query("release savepoint int001_sesi");
  return hasil;
}

/** RPC service_role (C-010, k10, post_journal): tanpa peran/klaim authenticated. */
async function tanpaSesi(jalankan) {
  await client.query("savepoint int001_tanpa_sesi");
  let hasil;
  let galat;
  try {
    await client.query("reset role");
    await client.query("select set_config('request.jwt.claims', '', true)");
    await client.query("select set_config('request.jwt.claim.sub', '', true)");
    await client.query("select set_config('request.jwt.claim.role', '', true)");
    hasil = await jalankan();
  } catch (error) {
    galat = error;
  }
  if (galat) {
    await client.query("rollback to savepoint int001_tanpa_sesi");
    await client.query("release savepoint int001_tanpa_sesi");
    throw galat;
  }
  await client.query("release savepoint int001_tanpa_sesi");
  return hasil;
}

async function postJurnal({ tanggal = TANGGAL, tipe, id, nomor, pemicu, baris, actor }) {
  const hasil = await qa(
    `select public.post_journal(
       $1::timestamptz, $2::text, $3::uuid, $4::text, $5::text,
       $6::jsonb, 'IDR', $7::uuid, null
     ) as hasil`,
    [tanggal, tipe, id, nomor, pemicu, JSON.stringify(baris), actor],
  );
  assert.ok(hasil?.hasil?.jurnal_id, `post_journal ${tipe} gagal`);
  return hasil.hasil;
}

async function barisJurnal(jurnalId) {
  return q(
    `select a.peran, d.debit::text as debit, d.kredit::text as kredit
     from public.detail_jurnal d join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1 order by a.peran`,
    [jurnalId],
  );
}

async function snapshotLedger() {
  return qa(
    `select
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(debit), 0)::text from public.detail_jurnal) as debit,
       (select coalesce(sum(kredit), 0)::text from public.detail_jurnal) as kredit`,
  );
}

function selisihSnapshot(awal, akhir) {
  return {
    jurnal: akhir.jurnal - awal.jurnal,
    detail: akhir.detail - awal.detail,
    debit: uang(akhir.debit) - uang(awal.debit),
    kredit: uang(akhir.kredit) - uang(awal.kredit),
  };
}

async function semuaBarisLedger() {
  const baris = await q(
    `select d.id::text as baris_id, d.debit::text, d.kredit::text,
            j.id::text as jurnal_id, j.tanggal::text, j.created_at::text as dibuat_pada,
            j.sumber_tipe, j.sumber_nomor, j.sumber_pemicu,
            a.id::text as akun_id, a.nomor as akun_nomor, a.nama as akun_nama, a.peran as akun_peran
     from public.detail_jurnal d
     join public.jurnal j on j.id = d.jurnal_id
     join public.akun a on a.id = d.akun_id`,
  );
  return baris.map((b) => ({
    akunId: b.akun_id,
    akunNama: b.akun_nama,
    akunNomor: b.akun_nomor,
    akunPeran: b.akun_peran,
    barisId: b.baris_id,
    dibuatPada: b.dibuat_pada,
    debit: b.debit,
    jurnalId: b.jurnal_id,
    kredit: b.kredit,
    sumberNomor: b.sumber_nomor,
    sumberPemicu: b.sumber_pemicu,
    sumberTipe: b.sumber_tipe,
    tanggal: b.tanggal,
  }));
}

// ---------------------------------------------------------------------------
// Fixture rantai siklus — hanya tulisan dokumen; semua jurnal lewat RPC.
// ---------------------------------------------------------------------------

async function produkUji(kode, tipe, actor) {
  await client.query(
    `insert into public.produk (kode, nama, tipe, satuan_dasar_id, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $5)`,
    [kode, `INT-001 ${kode}`, tipe, SATUAN, actor],
  );
  return (await qa("select id from public.produk where kode = $1", [kode])).id;
}

async function akuntanUji(tag) {
  const id = randomUUID();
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
    [id, `uji-int001-${id.slice(0, 8)}@lionmesh.test`],
  );
  await client.query(
    `insert into public.profiles (id, display_name, peran, aktif)
     values ($1, $2, 'Accounting', true)
     on conflict (id) do update set peran = 'Accounting', aktif = true`,
    [id, `Akuntan uji INT-001 ${tag}`],
  );
  return id;
}

async function rekeningUji(tag) {
  const hasil = await qa(
    `insert into public.rekening_bank (nama_bank, nomor, nama_pemilik, aktif)
     values ($1, $2, $3, true) returning id`,
    [
      `Bank uji INT-001 ${tag}`,
      "9" + BigInt("0x" + randomUUID().slice(0, 8)).toString().padStart(20, "0"),
      `PT uji ${tag}`,
    ],
  );
  return hasil.id;
}

/** PR → PO → penerimaan → QC → invoice cocok → invoice tercatat (PG-008/009). */
async function invoiceTercatat({ tag, supplierId, produkId, tanggal, verifikator, urut }) {
  const pr = await rpc("ajukan_pr", ["uuid", "uuid", "date", "jsonb", "text"], [
    A.GUDANG,
    GUDANG_UTAMA,
    "2041-12-31",
    [{ produk_id: produkId, satuan_id: SATUAN, qty: "5" }],
    `INT-001 ${tag} PR ${urut}`,
  ]);
  const prId = pr.permintaan_id;
  await rpc("periksa_pr", ["uuid", "bigint", "uuid"], [
    prId,
    (await dokumen(prId)).versi,
    A.PEMBELIAN,
  ]);
  await rpc("setujui_dokumen", ["uuid", "bigint", "uuid"], [
    prId,
    (await dokumen(prId)).versi,
    A.MANAJEMEN,
  ]);
  const prItem = (
    await q(
      "select id from public.permintaan_pembelian_item where permintaan_id = $1",
      [prId],
    )
  )[0].id;
  await rpc(
    "simpan_penawaran_harga",
    ["uuid", "uuid", "uuid", "numeric", "date", "uuid"],
    [prId, prItem, supplierId, 100, "2041-06-01", A.PEMBELIAN],
  );
  await rpc(
    "tetapkan_pemasok_pr_dengan_alasan",
    ["uuid", "bigint", "uuid", "text", "uuid"],
    [prId, (await dokumen(prId)).versi, supplierId, null, A.PEMBELIAN],
  );
  const po = await rpc(
    "terbitkan_po",
    ["uuid", "bigint", "jsonb", "date", "uuid"],
    [
      prId,
      (await dokumen(prId)).versi,
      [{ item_id: prItem, qty: "5" }],
      tanggal,
      A.PEMBELIAN,
    ],
  );
  const poId = po.po_id;
  const poItem = (await q("select id from public.po_item where po_id = $1", [poId]))[0].id;
  const terima = await rpc(
    "catat_penerimaan",
    ["uuid", "bigint", "uuid", "text", "jsonb", "date", "uuid"],
    [
      poId,
      (await dokumen(poId)).versi,
      GUDANG_UTAMA,
      "PENUH",
      [{ po_item_id: poItem, qty_diterima: "5" }],
      tanggal,
      A.GUDANG,
    ],
  );
  const penerimaanId = terima.penerimaan_id;
  const itemId = (
    await q(
      "select id from public.penerimaan_item where penerimaan_id = $1",
      [penerimaanId],
    )
  )[0].id;
  const qc = await rpc(
    "catat_qc_penerimaan",
    ["uuid", "bigint", "jsonb", "timestamptz", "uuid"],
    [
      penerimaanId,
      (await dokumen(penerimaanId)).versi,
      [{ penerimaan_item_id: itemId, qty_lulus: "5" }],
      `${tanggal} 08:00:00+00`,
      A.QC,
    ],
  );
  assert.ok(qc.jurnal_id, "QC lulus harus membuat jurnal PENERIMAAN_BARANG");
  const invoice = await rpc(
    "catat_invoice_pemasok",
    ["uuid", "text", "date", "integer", "text", "numeric", "jsonb", "uuid"],
    [
      penerimaanId,
      `INV-INT001-${tag}-${urut}`,
      tanggal,
      30,
      `FP-INT001-${tag}-${urut}`,
      25, // DPP 500 × tarif uji 5%
      [{ penerimaan_item_id: itemId, qty: "5", harga_satuan_dpp: "100" }],
      A.ACCOUNTING,
    ],
  );
  assert.equal(invoice.status, "COCOK", `invoice ${urut} harus COCOK`);
  await rpc("sahkan_invoice_pemasok", ["uuid", "bigint", "uuid"], [
    invoice.invoice_id,
    (await dokumen(invoice.invoice_id)).versi,
    verifikator,
  ]);
  return { invoiceId: invoice.invoice_id, qcJurnalId: qc.jurnal_id };
}

async function bayarPemasok({ supplierId, rekeningId, nominal, tanggal }) {
  const hasil = await rpc(
    "catat_pembayaran_pemasok",
    ["uuid", "uuid", "numeric", "date", "uuid"],
    [supplierId, rekeningId, nominal, tanggal, A.FINANCE],
  );
  return { bayarId: hasil.pembayaran_id, alokasi: hasil.alokasi };
}

async function sukseskanBayarPemasok(bayarId, tanggal, tag) {
  await rpc("verifikasi_pembayaran_pemasok", ["uuid", "uuid"], [
    bayarId,
    A.ACCOUNTING,
  ]);
  return rpc(
    "catat_hasil_transfer_pemasok",
    ["uuid", "bigint", "boolean", "text", "text", "uuid"],
    [
      bayarId,
      (await dokumen(bayarId)).versi,
      true,
      `uji://int001/${tag}/${bayarId}`,
      null,
      A.FINANCE,
    ],
  );
}

/** PD-008 — surat jalan + faktur dengan jurnal HPP dan penjualan. */
async function rantaiPenjualan(tag) {
  const prefiks = `INT-${tag}-PD`;
  const produk = await produkUji(`${prefiks}-BAHAN`, "bahan", A.ACCOUNTING);
  const gudang = (await qa(
    "insert into public.gudang (kode, nama, aktif) values ($1, $2, true) returning id",
    [`${prefiks}-GUDANG`, `Gudang uji ${tag}`],
  )).id;
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [
      produk,
      gudang,
      TANGGAL,
      "MASUK",
      200,
      5000,
      "MANUAL",
      randomUUID(),
      `Stok awal uji INT-001 ${tag}`,
      A.ACCOUNTING,
    ],
  );
  const pelanggan = (await qa(
    `insert into public.pelanggan (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, 10000000, 'aktif') returning id`,
    [`${prefiks}-PLG`, `Pelanggan uji ${tag}`],
  )).id;
  const so = (await qa(
    `insert into public.pesanan
       (nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn, total, tarif_ppn, created_by)
     values ($1, $2, $3, 'DIFAKTURKAN', 1000000, 1000000, 110000, 1110000, 0.1100, $4)
     returning id`,
    [`${prefiks}-SO`, "2041-05-01", pelanggan, A.ACCOUNTING],
  )).id;
  const sj = (await qa(
    `insert into public.pengiriman (nomor, pesanan_id, tanggal_pengiriman, status, created_by)
     values ($1, $2, $3, 'DIKIRIM', $4) returning id`,
    [`${prefiks}-SJ`, so, "2041-05-10", A.ACCOUNTING],
  )).id;
  const faktur = (await qa(
    `insert into public.faktur
       (nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, created_by)
     values ($1, $2, $3, $4, $5::date, 30, ($5::date + 30), 1000000, 0.1100,
             110000, 1110000, 1110000, 'DITERBITKAN', $6) returning id`,
    [`${prefiks}-FP`, sj, so, pelanggan, "2041-05-15", A.ACCOUNTING],
  )).id;

  const hpp = await postJurnal({
    tipe: "PENGIRIMAN",
    id: sj,
    nomor: `${prefiks}-SJ`,
    pemicu: "KIRIM_PENGIRIMAN",
    actor: A.ACCOUNTING,
    baris: [
      { akun_peran: "hpp", debit: "1000000.00", kredit: "0.00" },
      { akun_peran: "persediaan_barang_jadi", debit: "0.00", kredit: "1000000.00" },
    ],
  });
  await client.query(
    "update public.pengiriman set jurnal_hpp_id = $2 where id = $1",
    [sj, hpp.jurnal_id],
  );
  const jual = await postJurnal({
    tipe: "FAKTUR",
    id: faktur,
    nomor: `${prefiks}-FP`,
    pemicu: "TERBITKAN_FAKTUR",
    actor: A.ACCOUNTING,
    baris: [
      { akun_peran: "piutang_usaha", debit: "1110000.00", kredit: "0.00" },
      { akun_peran: "penjualan", debit: "0.00", kredit: "1000000.00" },
      { akun_peran: "ppn_keluaran", debit: "0.00", kredit: "110000.00" },
    ],
  });
  assert.equal((await qa("select jurnal_hpp_id from public.pengiriman where id = $1", [sj])).jurnal_hpp_id, hpp.jurnal_id);
  return { fakturId: faktur, hpp, jual, sj };
}

/** PG-009 — dua invoice tertua, pembayaran sebagian (AC-11). */
async function rantaiPembayaran(tag) {
  const prefiks = `INT-${tag}-PG`;
  await client.query(
    `insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif, created_by)
     values ($1, 5.00, '2041-01-01', true, $2)`,
    [`BARIS-UJI-${prefiks}-BUKAN-TARIF-REGULASI`, A.PEMBELIAN],
  );
  const verifikator = await akuntanUji(tag);
  const rekening = await rekeningUji(tag);
  const supplier = (await qa(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`${prefiks}-SUP`, A.PEMBELIAN],
  )).id;
  const p1 = await produkUji(`${prefiks}-P1`, "bahan", A.GUDANG);
  const p2 = await produkUji(`${prefiks}-P2`, "bahan", A.GUDANG);
  const inv1 = await invoiceTercatat({
    tag: prefiks,
    supplierId: supplier,
    produkId: p1,
    tanggal: TGL_INV_1,
    verifikator,
    urut: 1,
  });
  const inv2 = await invoiceTercatat({
    tag: prefiks,
    supplierId: supplier,
    produkId: p2,
    tanggal: TGL_INV_2,
    verifikator,
    urut: 2,
  });
  const bayar = await bayarPemasok({
    supplierId: supplier,
    rekeningId: rekening,
    nominal: 600, // invoice tertua 525 + 75 dari invoice kedua
    tanggal: TGL_BAYAR,
  });
  const hasil = await sukseskanBayarPemasok(bayar.bayarId, TGL_BAYAR, tag);
  return { bayar, hasil, inv1, inv2 };
}

/** PR-007 via PR-006 — biaya produksi, QC, penerimaan, dan HPP final. */
async function rantaiProduksi(tag) {
  const prefiks = `INT-${tag}-PR`;
  const bahan = await produkUji(`${prefiks}-BAHAN`, "bahan", A.PRODUKSI);
  const induk = await produkUji(`${prefiks}-FG`, "barang_jadi", A.PRODUKSI);
  await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [
      bahan,
      GUDANG_UTAMA,
      "2041-05-01 09:00:00 Asia/Jakarta",
      "MASUK",
      300,
      100,
      "MANUAL",
      randomUUID(),
      `Stok awal uji PR ${tag}`,
      A.GUDANG,
    ],
  );
  const versi = await rpc(
    "k10_simpan_versi_bom",
    ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
    [
      A.PRODUKSI,
      induk,
      "2041-05-01",
      10,
      0,
      JSON.stringify([
        { komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 },
      ]),
      randomUUID(),
    ],
  );
  const wo = await rpc(
    "k10_buat_spk",
    ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
    [
      A.PRODUKSI,
      induk,
      versi.versi_id,
      GUDANG_UTAMA,
      "2041-05-20",
      "2041-05-30",
      100,
      randomUUID(),
    ],
  );
  const woId = wo.wo_id;
  for (const tujuan of ["CEK_BAHAN", "BAHAN_CUKUP"]) {
    await rpc(
      "k10_pindah_status_spk",
      ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
      [A.GUDANG, woId, null, tujuan, "CEK_BAHAN", randomUUID(), null],
    );
  }
  const keluar = await rpc(
    "k10_keluarkan_bahan",
    ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
    [
      A.GUDANG,
      woId,
      bahan,
      SATUAN,
      GUDANG_UTAMA,
      100,
      TGL_PRODUKSI,
      randomUUID(),
      `Pemakaian bahan uji ${tag}`,
    ],
  );
  const pengeluaranId = keluar.pengeluaran_id;
  await rpc(
    "k10_konfirmasi_pemakaian",
    ["uuid", "uuid", "uuid", "numeric", "text", "text"],
    [
      A.PRODUKSI,
      woId,
      pengeluaranId,
      0,
      randomUUID(),
      `Konfirmasi uji ${tag}`,
    ],
  );
  const hasil = await rpc(
    "k10_catat_hasil",
    ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
    [A.PRODUKSI, woId, 1, 100, randomUUID(), TGL_PRODUKSI, `Hasil uji ${tag}`],
  );
  await rpc(
    "k10_tetapkan_tarif_overhead",
    ["uuid", "date", "numeric", "numeric", "text", "text"],
    [A.ACCOUNTING, "2041-01-01", 100, 1000, randomUUID(), `Tarif uji ${tag}`],
  );
  const kjk1 = await rpc(
    "k10_catat_kjk",
    ["uuid", "uuid", "uuid", "date", "numeric", "numeric", "text", "text"],
    [A.PRODUKSI, woId, KARYAWAN_PRODUKSI, "2041-05-21", 10, 50, randomUUID(), `KJK 1 ${tag}`],
  );
  const kjk2 = await rpc(
    "k10_catat_kjk",
    ["uuid", "uuid", "uuid", "date", "numeric", "numeric", "text", "text"],
    [A.PRODUKSI, woId, KARYAWAN_PRODUKSI, "2041-05-22", 20, 50, randomUUID(), `KJK 2 ${tag}`],
  );
  const tkl = await rpc(
    "k10_bebankan_tkl",
    ["uuid", "uuid", "uuid[]", "timestamptz", "text"],
    [
      A.ACCOUNTING,
      woId,
      [kjk1.kartu_id, kjk2.kartu_id],
      TGL_PRODUKSI,
      randomUUID(),
    ],
  );
  const overhead = await rpc(
    "k10_bebankan_overhead",
    ["uuid", "uuid", "numeric", "timestamptz", "text"],
    [A.ACCOUNTING, woId, 8, TGL_PRODUKSI, randomUUID()],
  );
  const kunciQc = randomUUID();
  await rpc(
    "k10_catat_qc",
    ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
    [A.QC, hasil.hasil_id, woId, 100, 0, 0, kunciQc, `QC uji ${tag}`],
  );
  await rpc(
    "k10_terima_barang_jadi",
    ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text", "text"],
    [A.GUDANG, woId, GUDANG_UTAMA, 100, TGL_TERIMA, kunciQc, randomUUID(), `Terima uji ${tag}`],
  );
  const hpp = await rpc(
    "k10_hitung_hpp_final",
    ["uuid", "uuid", "text"],
    [A.ACCOUNTING, woId, randomUUID()],
  );
  assert.ok(Number(hpp.total_hpp) > 0, "HPP final uji harus bernilai positif");
  assert.ok(Number(tkl.total) > 0, "Pembebanan TKL uji harus bernilai positif");
  assert.ok(Number(overhead.nominal) > 0, "Overhead uji harus bernilai positif");
  return { hpp, overhead, pengeluaranId, tkl, woId };
}

/** GJ-007 — akrual saat DISETUJUI + pembayaran gaji (D-49, D-60b). */
async function rantaiPayroll(tag) {
  const dok = await qa(
    `insert into public.dokumen
       (tipe, nomor, periode, status, pembuat_id, nominal, diposting)
     values ('PERIODE_GAJI', $1, $2::date, 'TERBUKA', $3, 1000000, false)
     returning id`,
    [`INT-${tag}-PAYROLL`, "2041-05-01", A.HR],
  );
  await client.query(
    `insert into public.periode_gaji
       (dokumen_id, kode, nama, tanggal_mulai, tanggal_selesai, created_by, updated_by)
     values ($1, '2041-05', $2, '2041-05-01', $3::date, $4, $4)`,
    [dok.id, `Periode gaji uji INT-001 ${tag}`, TGL_PAYROLL, A.HR],
  );
  // Fixture status: TERVALIDASI adalah prasyarat hitung draft (GJ-004).
  await client.query(
    "update public.dokumen set status = 'TERVALIDASI' where id = $1",
    [dok.id],
  );
  const karyawan = await qa(
    "select id, nik, nama, departemen_id from public.karyawan where id = $1",
    [KARYAWAN_ADMIN],
  );
  assert.ok(karyawan, "Seed karyawan uji tidak ditemukan");
  const departemen = (await qa(
    "select nama from public.departemen where id = $1",
    [karyawan.departemen_id],
  )).nama;
  const periodeId = (await qa(
    "select id from public.periode_gaji where dokumen_id = $1",
    [dok.id],
  )).id;

  await denganSesi(A.HR, () =>
    rpc("simpan_draft_payroll", ["uuid", "jsonb", "jsonb", "jsonb"], [
      periodeId,
      { kode: `INT-${tag}`, sumber: "fixture-verifikasi" },
      [],
      JSON.stringify([
        {
          karyawan_id: karyawan.id,
          nama: karyawan.nama,
          nik: karyawan.nik,
          departemen: departemen,
          perlu_penyesuaian_tahunan: false,
          komponen: [
            {
              kode: "GAJI_POKOK",
              label: "Gaji pokok",
              jenis: "tambah",
              nilai: "1000000",
              nilai_mentah: "1000000.0000",
              dasar: "fixture INT-001",
              versi_tarif: `INT-${tag}`,
            },
            {
              kode: "PPH21",
              label: "PPh 21",
              jenis: "kurang",
              nilai: "100000",
              nilai_mentah: "100000.0000",
              dasar: "fixture INT-001",
              versi_tarif: `INT-${tag}`,
            },
          ],
        },
      ]),
    ]),
  );
  await denganSesi(A.ACCOUNTING, () =>
    rpc("periksa_payroll", ["uuid", "text"], [
      periodeId,
      `Diperiksa uji INT-001 ${tag}`,
    ]),
  );
  const akrual = await denganSesi(A.DIREKSI, () =>
    rpc("gj007_akrual_payroll", ["uuid", "text", "jsonb"], [
      periodeId,
      `Disetujui uji INT-001 ${tag}`,
      [
        { akun_peran: "beban_gaji_admin", debit: "900000", kredit: "0" },
        { akun_peran: "utang_gaji", debit: "0", kredit: "900000" },
      ],
    ]),
  );
  assert.equal((await dokumen(dok.id)).status, "DISETUJUI");

  await denganSesi(A.FINANCE, () =>
    rpc(
      "kirim_batch_gaji",
      ["uuid", "text", "text", "text", "integer", "jsonb"],
      [
        periodeId,
        `uji://int001/${tag}.pdf`,
        "bukti.pdf",
        "application/pdf",
        1,
        JSON.stringify([
          {
            karyawan_id: karyawan.id,
            status: "DIBAYAR",
            referensi: `INT001-BAYAR-${tag}`,
          },
        ]),
      ],
    ),
  );
  const percobaan = await qa(
    `select pc.id, pc.referensi, t.nominal::text as nominal
     from public.percobaan_transfer_gaji pc
     join public.transfer_gaji t on t.id = pc.transfer_gaji_id
     where t.periode_gaji_id = $1 and pc.status = 'DIBAYAR'`,
    [periodeId],
  );
  assert.ok(percobaan, "Tidak ada percobaan transfer berhasil");
  const bayar = await postJurnal({
    tanggal: `${TGL_PAYROLL} 10:00:00 Asia/Jakarta`,
    tipe: "PEMBAYARAN_GAJI",
    id: percobaan.id,
    nomor: percobaan.referensi,
    pemicu: "BAYAR_GAJI",
    actor: A.FINANCE,
    baris: [
      { akun_peran: "utang_gaji", debit: percobaan.nominal, kredit: "0" },
      { akun_peran: "kas_bank", debit: "0", kredit: percobaan.nominal },
    ],
  });
  return { akrual, bayar, dokumenId: dok.id, periodeId };
}

/** Satu putaran rantai lengkap; mengembalikan id jurnal untuk AC-14/AC-10. */
async function jalankanRantai() {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const penjualan = await rantaiPenjualan(tag);
  const pembayaran = await rantaiPembayaran(tag);
  const produksi = await rantaiProduksi(tag);
  const payroll = await rantaiPayroll(tag);
  return { payroll, penjualan, pembayaran, produksi, tag };
}

// ---------------------------------------------------------------------------
// Pembuktian AC
// ---------------------------------------------------------------------------

async function sumberAda(tipe, id) {
  const tabel = {
    FAKTUR: "faktur",
    HASIL_PRODUKSI: "hasil_produksi",
    INVOICE_PEMASOK: "invoice_pemasok",
    PAYROLL_GAJI: "periode_gaji",
    PEMBAYARAN_GAJI: "percobaan_transfer_gaji",
    PEMBAYARAN_PEMASOK: "pembayaran_pemasok",
    PENERIMAAN_BARANG: "penerimaan",
    PENERIMAAN_BARANG_JADI: "mutasi_stok",
    PENGIRIMAN: "pengiriman",
    PEMBALIKAN: "jurnal",
    PEMAKAIAN_BAHAN: "pengeluaran_bahan",
    PERINTAH_PRODUKSI: "kartu_jam_kerja",
  };
  if (tipe === "PENERIMAAN_BARANG") {
    const ada = await qa(
      "select exists(select 1 from public.penerimaan where dokumen_id = $1) as ada",
      [id],
    );
    return ada.ada;
  }
  if (tipe === "PERINTAH_PRODUKSI") {
    // K10 memakai sumber_id heterogen: TKL → kartu jam, overhead → tarif,
    // penyesuaian HPP → WO; event biaya menyambungkan semua jurnal ke WO.
    const ada = await qa(
      `select exists(select 1 from public.kartu_jam_kerja where id = $1)
                or exists(select 1 from public.perintah_produksi where dokumen_id = $1)
                or exists(select 1 from public.tarif_overhead where id = $1)
                or exists(select 1 from public.biaya_produksi_event where id = $1) as ada`,
      [id],
    );
    return ada.ada;
  }
  if (tipe === "INVOICE_PEMASOK" || tipe === "PEMBAYARAN_PEMASOK") {
    const ada = await qa(
      `select exists(select 1 from public.${tabel[tipe]} where dokumen_id = $1) as ada`,
      [id],
    );
    return ada.ada;
  }
  const namaTabel = tabel[tipe];
  if (!namaTabel) return false;
  const ada = await qa(
    `select exists(select 1 from public.${namaTabel} where id = $1) as ada`,
    [id],
  );
  return ada.ada;
}

function daftarKodeModul() {
  const hasil = [];
  const jalan = (direktori) => {
    for (const entri of readdirSync(direktori, { withFileTypes: true })) {
      const lokasi = join(direktori, entri.name);
      if (entri.isDirectory()) jalan(lokasi);
      else if (/\.(ts|tsx)$/.test(entri.name) && !/\.test\.(ts|tsx)$/.test(entri.name))
        hasil.push(lokasi);
    }
  };
  jalan("src/modules");
  return hasil;
}

function tanpaKomentar(isi) {
  return isi.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

async function cekTulisanJurnalLangsung() {
  const pola = [
    /\b(?:insert\s+into|update|delete\s+from)\s+(?:public\.)?(?:jurnal|detail_jurnal)\b/i,
    /\.from\(\s*["'](?:public\.)?(?:jurnal|detail_jurnal)["']\s*\)\s*\.\s*(?:insert|update|delete)\b/i,
  ];
  const temuan = [];
  for (const berkas of daftarKodeModul()) {
    const isi = tanpaKomentar(await readFile(berkas, "utf8"));
    for (const regex of pola) {
      if (regex.test(isi)) temuan.push(berkas);
    }
  }
  return [...new Set(temuan)];
}

async function cekNomorAkunLiteral() {
  const nomor = (await q("select nomor from public.akun order by nomor")).map((a) =>
    String(a.nomor).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  nomor.sort((a, b) => b.length - a.length);
  const pola = new RegExp(
    `(["'\`])(?:0*)(${nomor.join("|")})\\1`,
  );
  const temuan = [];
  for (const berkas of daftarKodeModul()) {
    const isi = tanpaKomentar(await readFile(berkas, "utf8"));
    if (pola.test(isi)) temuan.push(berkas);
  }
  return { nomor: nomor.length, temuan: [...new Set(temuan)] };
}

async function jalankanPemeriksaan(chain, awal, sesudah, pertamaDelta, keduaDelta) {
  const jumlah = selisihSnapshot(awal, sesudah);
  await catat("SETUP", "Rantai PD-008 → PG-009 → PR-007/PR-006 → GJ-007 berjalan", async () =>
    `${jumlah.jurnal} jurnal / ${jumlah.detail} baris dibuat`,
  );

  await catat("AC-01", "Total debit seluruh jurnal sama dengan total kredit", async () => {
    const total = await qa(
      `select coalesce(sum(debit), 0)::text as debit,
              coalesce(sum(kredit), 0)::text as kredit
       from public.detail_jurnal`,
    );
    assert.ok(total, "AC-01: total jurnal tidak terbaca");
    assert.equal(total.debit, total.kredit, "AC-01: selisih debit/kredit global");
    return `debit = kredit = Rp ${uang(total.debit).toLocaleString("id-ID")}`;
  });

  await catat("AC-02", "Setiap header jurnal balance tanpa toleransi", async () => {
    const hasil = await qa(
      `select count(*)::int as jurnal,
              count(*) filter (where debit <> kredit)::int as tidak_balance
       from (
         select d.jurnal_id, sum(d.debit) as debit, sum(d.kredit) as kredit
         from public.detail_jurnal d group by d.jurnal_id
       ) x`,
    );
    assert.ok(hasil.jurnal > 0, "AC-02: tidak ada jurnal untuk diperiksa");
    assert.equal(hasil.tidak_balance, 0, "AC-02: ada jurnal tidak balance");
    return `${hasil.jurnal} jurnal, 0 selisih`;
  });

  await catat("AC-03", "Setiap baris memakai akun COA yang ada dan aktif", async () => {
    const hasil = await qa(
      `select count(*)::int as baris,
              count(*) filter (where a.id is null or a.aktif is distinct from true)::int as menggantung
       from public.detail_jurnal d
       left join public.akun a on a.id = d.akun_id`,
    );
    assert.ok(hasil.baris > 0, "AC-03: tidak ada baris untuk diperiksa");
    assert.equal(hasil.menggantung, 0, "AC-03: akun tidak dikenal atau nonaktif");
    return `${hasil.baris} baris, 0 akun menggantung`;
  });

  await catat("AC-04", "Sumber jurnal lengkap dan menunjuk dokumen yang ada", async () => {
    const jurnal = await q(
      `select id, sumber_tipe, sumber_id, sumber_nomor, sumber_pemicu
       from public.jurnal order by created_at, id`,
    );
    assert.ok(jurnal.length > 0, "AC-04: tidak ada jurnal");
    for (const j of jurnal) {
      assert.ok(j.sumber_tipe && j.sumber_id && j.sumber_nomor && j.sumber_pemicu,
        `AC-04: jurnal ${j.id} memiliki sumber kosong`);
      const terdaftar = await qa(
        "select exists(select 1 from public.jenis_sumber_jurnal where kode = $1) as ada",
        [j.sumber_tipe],
      );
      assert.ok(terdaftar.ada, `AC-04: jenis sumber ${j.sumber_tipe} tidak terdaftar`);
      assert.ok(await sumberAda(j.sumber_tipe, j.sumber_id),
        `AC-04: sumber ${j.sumber_tipe}/${j.sumber_id} tidak ditemukan`);
    }
    return `${jurnal.length} jurnal memiliki sumber yang dapat ditelusuri`;
  });

  const barisLedger = await semuaBarisLedger();

  await catat("AC-05", "Neraca saldo core C-009 seimbang dan cocok dengan ledger", async () => {
    const neraca = coreLaporan.hitungNeracaSaldo(barisLedger);
    assert.equal(neraca.selisihCents, "0", "AC-05: neraca saldo tidak seimbang");
    assert.ok(neraca.seimbang, "AC-05: seimbang bernilai false");
    // hitungNeracaSaldo() core NETTED per akun, bukan gross sum(debit).
    const sql = await qa(
      `select coalesce(sum(case when neto > 0 then neto else 0 end), 0)::text as debit,
              coalesce(sum(case when neto < 0 then -neto else 0 end), 0)::text as kredit
       from (
         select sum(debit - kredit) as neto
         from public.detail_jurnal
         group by akun_id
       ) x`,
    );
    assert.equal(neraca.totalDebitCents, uangKeCents(sql.debit).toString(),
      "AC-05: total debit core tidak cocok dengan net per akun");
    assert.equal(neraca.totalKreditCents, uangKeCents(sql.kredit).toString(),
      "AC-05: total kredit core tidak cocok dengan net per akun");
    return `debit = kredit = ${neraca.totalDebitCents} sen (selisih 0)`;
  });

  await catat("AC-06", "Laba rugi core C-009 tertelusur ke jurnal per siklus", async () => {
    const siklus = {
      "GJ-007": ["PAYROLL_GAJI", "PEMBAYARAN_GAJI"],
      "PD-008": ["FAKTUR", "PENGIRIMAN"],
      "PG-009": ["INVOICE_PEMASOK", "PEMBAYARAN_PEMASOK", "PENERIMAAN_BARANG"],
      "PR-007": [
        "HASIL_PRODUKSI",
        "PEMAKAIAN_BAHAN",
        "PERINTAH_PRODUKSI",
        "PENERIMAAN_BARANG_JADI",
      ],
    };
    const labels = Object.keys(siklus);
    const saldo = Object.fromEntries(labels.map((label) => [label, { beban: 0n, pendapatan: 0n }]));
    let tidakTerpetakan = 0;
    for (const baris of barisLedger) {
      const kelompok = coreLaporan.kelompokAkun(baris.akunPeran);
      if (kelompok !== "pendapatan" && kelompok !== "beban") continue;
      const label = labels.find((nama) => siklus[nama].includes(baris.sumberTipe));
      if (!label) {
        tidakTerpetakan += 1;
        continue;
      }
      const nilai = kelompok === "pendapatan"
        ? uangKeCents(baris.kredit) - uangKeCents(baris.debit)
        : uangKeCents(baris.debit) - uangKeCents(baris.kredit);
      saldo[label][kelompok] += nilai;
    }
    assert.equal(tidakTerpetakan, 0, "AC-06: ada angka laba rugi tanpa siklus sumber");
    const labaRugi = coreLaporan.hitungLabaRugi(barisLedger);
    let pendapatan = 0n;
    let beban = 0n;
    for (const label of labels) {
      pendapatan += saldo[label].pendapatan;
      beban += saldo[label].beban;
    }
    assert.equal(pendapatan.toString(), labaRugi.totalPendapatanCents, "AC-06: total pendapatan berbeda");
    assert.equal(beban.toString(), labaRugi.totalBebanCents, "AC-06: total beban berbeda");
    for (const label of labels) {
      const adaJurnal = await qa(
        `select count(*)::int as jumlah from public.jurnal where sumber_tipe = any($1::text[])`,
        [siklus[label]],
      );
      assert.ok(adaJurnal.jumlah > 0, `AC-06: tidak ada jurnal untuk ${label}`);
    }
    const ringkas = labels
      .map((label) => `${label} ${(saldo[label].pendapatan - saldo[label].beban).toString()} sen`)
      .join(", ");
    return `pendapatan ${pendapatan} sen = beban ${beban} sen berbeda; ${ringkas}`;
  });

  await catat("AC-07", "Tidak ada tulisan langsung ke tabel jurnal di src/modules", async () => {
    const temuan = await cekTulisanJurnalLangsung();
    assert.deepEqual(temuan, [], `AC-07: tulisan jurnal langsung di ${temuan.join(", ")}`);
    return `${daftarKodeModul().length} berkas modul diperiksa, 0 tulisan langsung`;
  });

  await catat("AC-09", "Dua run rantai menghasilkan jumlah dan total yang sama", async () => {
    assert.deepEqual(keduaDelta, pertamaDelta,
      `AC-09: run berbeda — ${JSON.stringify(pertamaDelta)} vs ${JSON.stringify(keduaDelta)}`);
    return `${JSON.stringify(keduaDelta)} identik pada dua run`;
  });

  await catat("AC-11", "Pembayaran pemasok Dr utang_usaha / Cr kas, alokasi tertua dulu", async () => {
    const alokasi = chain.pembayaran.bayar.alokasi ?? [];
    assert.equal(alokasi.length, 2, "AC-11: pembayaran harus dialokasikan ke dua invoice");
    assert.equal(String(alokasi[0].invoice_id), String(chain.pembayaran.inv1.invoiceId),
      "AC-11: invoice tertua harus dialokasikan lebih dulu");
    assert.equal(String(alokasi[1].invoice_id), String(chain.pembayaran.inv2.invoiceId),
      "AC-11: invoice kedua menyusul");
    assert.deepEqual(alokasi.map((a) => Number(a.nominal)), [525, 75]);
    const baris = await barisJurnal(chain.pembayaran.hasil.jurnal_id);
    assert.deepEqual(baris.map((b) => b.peran), ["kas_bank", "utang_usaha"]);
    assert.equal(baris.find((b) => b.peran === "utang_usaha").debit, "600.00");
    assert.equal(baris.find((b) => b.peran === "kas_bank").kredit, "600.00");
    return `525 + 75 tertua dulu; Dr utang 600 = Cr kas 600`;
  });

  await catat("AC-12", "Akrual dan pembayaran gaji; utang_gaji nol setelah dibayar", async () => {
    const akrual = await barisJurnal(chain.payroll.akrual.jurnal_id);
    assert.deepEqual(akrual.map((b) => b.peran), ["beban_gaji_admin", "utang_gaji"]);
    assert.equal(akrual.find((b) => b.peran === "beban_gaji_admin").debit, "900000.00");
    assert.equal(akrual.find((b) => b.peran === "utang_gaji").kredit, "900000.00");
    const bayar = await barisJurnal(chain.payroll.bayar.jurnal_id);
    assert.deepEqual(bayar.map((b) => b.peran), ["kas_bank", "utang_gaji"]);
    assert.equal(bayar.find((b) => b.peran === "utang_gaji").debit, "900000.00");
    assert.equal(bayar.find((b) => b.peran === "kas_bank").kredit, "900000.00");
    const sisa = await qa(
      `select coalesce(sum(d.kredit - d.debit), 0)::text as sisa
       from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id
       where a.peran = 'utang_gaji'
         and d.jurnal_id = any($1::uuid[])`,
      [[chain.payroll.akrual.jurnal_id, chain.payroll.bayar.jurnal_id]],
    );
    assert.equal(Number(sisa.sisa), 0, "AC-12: utang_gaji belum nol");
    return `Dr beban 900.000 / Cr utang gaji 900.000 → Dr utang / Cr kas → sisa 0`;
  });

  await catat("AC-13", "Tidak ada nomor akun literal di kode modul", async () => {
    const hasil = await cekNomorAkunLiteral();
    assert.deepEqual(hasil.temuan, [], `AC-13: nomor akun literal di ${hasil.temuan.join(", ")}`);
    return `${hasil.nomor} nomor COA dicocokkan, 0 literal pada ${daftarKodeModul().length} berkas`;
  });

  await catat("AC-14", "Kejadian PT-02 (1)–(7) memakai jenis dan peran yang benar", async () => {
    const kejadian = [
      { id: "1", tipe: "PENERIMAAN_BARANG", pemicu: "QC_LULUS", peran: ["gr_ir", "persediaan_bahan"] },
      { id: "2", tipe: "INVOICE_PEMASOK", pemicu: "SAHKAN", peran: ["gr_ir", "utang_usaha"] },
      { id: "3a", tipe: "PENGIRIMAN", pemicu: "KIRIM_PENGIRIMAN", peran: ["hpp", "persediaan_barang_jadi"] },
      { id: "3b", tipe: "FAKTUR", pemicu: "TERBITKAN_FAKTUR", peran: ["penjualan", "piutang_usaha"] },
      { id: "4", tipe: "PERINTAH_PRODUKSI", pemicu: "TKL kartu", peran: ["barang_dalam_proses", "tenaga_kerja_langsung"] },
      { id: "5", tipe: "PEMBAYARAN_PEMASOK", pemicu: "POSTING", peran: ["kas_bank", "utang_usaha"] },
      { id: "6", tipe: "PAYROLL_GAJI", pemicu: "SETUJUI_PAYROLL", peran: ["beban_gaji_admin", "utang_gaji"] },
      { id: "7", tipe: "PEMBAYARAN_GAJI", pemicu: "BAYAR_GAJI", peran: ["kas_bank", "utang_gaji"] },
    ];
    for (const kejadianItem of kejadian) {
      const jurnal = await q(
        `select j.id, string_agg(distinct a.peran, ',' order by a.peran) as peran
         from public.jurnal j
         join public.detail_jurnal d on d.jurnal_id = j.id
         join public.akun a on a.id = d.akun_id
         where j.sumber_tipe = $1 and j.sumber_pemicu like $2
         group by j.id`,
        [kejadianItem.tipe, `%${kejadianItem.pemicu}%`],
      );
      const cocok = jurnal.some((j) =>
        kejadianItem.peran.every((peran) => j.peran.split(",").includes(peran)));
      assert.ok(cocok,
        `AC-14 kejadian ${kejadianItem.id}: tidak ada jurnal ${kejadianItem.tipe} dengan peran ${kejadianItem.peran.join("/")}`);
    }
    return "kejadian 1–7 (delapan jurnal termasuk HPP+faktur) sesuai pemetaan PT-02";
  });
}

let awal = null;
let transaksiAktif = false;
for (const sinyal of ["SIGINT", "SIGTERM"]) {
  process.once(sinyal, async () => {
    try {
      if (transaksiAktif) await client.query("rollback");
    } catch {
      // Transaksi sudah selesai atau koneksi sudah ditutup.
    }
    await client.end().catch(() => {});
    process.exit(1);
  });
}

try {
  await client.connect();
  await client.query("begin");

  transaksiAktif = true;
  awal = await snapshotLedger();
  await client.query("savepoint int001_run_pertama");
  const pertama = await jalankanRantai();
  assert.ok(pertama.tag, "Run pertama rantai gagal");
  const akhirPertama = await snapshotLedger();
  await client.query("rollback to savepoint int001_run_pertama");
  await client.query("release savepoint int001_run_pertama");

  const chain = await jalankanRantai();
  const sesudah = await snapshotLedger();
  const kedua = selisihSnapshot(awal, sesudah);
  const pertamaDelta = selisihSnapshot(awal, akhirPertama);
  assert.deepEqual(kedua, pertamaDelta,
    `AC-09: run berbeda — ${JSON.stringify(pertamaDelta)} vs ${JSON.stringify(kedua)}`);

  await jalankanPemeriksaan(chain, awal, sesudah, pertamaDelta, kedua);
  // AC-08 — tutup periode C-010 lalu coba posting dari modul produksi.
  await client.query("savepoint int001_kunci");
  await catat("AC-08", "Posting ke periode terkunci ditolak tanpa baris tersimpan", async () => {
    const result = await tanpaSesi(() =>
      qa("select public.tutup_periode($1, $2, $3) as hasil", [
        KUNCI_PERIODE.tahun,
        KUNCI_PERIODE.bulan,
        A.ACCOUNTING,
      ]),
    );
    assert.equal(result.hasil.status, "kunci", "AC-08: periode tidak terkunci");
    const pesanAktor = await harusGagal(
      () =>
        tanpaSesi(() =>
          qa("select public.tutup_periode($1, $2, $3) as hasil", [
            KUNCI_PERIODE.tahun,
            KUNCI_PERIODE.bulan,
            A.FINANCE,
          ]),
        ),
      "Anda tidak berwenang menutup periode akuntansi",
      "AC-08 actor non-Accounting",
    );
    const status = await qa(
      "select status from public.periode_akuntansi where tahun = $1 and bulan = $2",
      [KUNCI_PERIODE.tahun, KUNCI_PERIODE.bulan],
    );
    assert.equal(status.status, "kunci", "AC-08: status periode bukan kunci");
    const sebelumPosting = await snapshotLedger();
    const pesan = await harusGagal(
      () =>
        tanpaSesi(() =>
          rpc(
            "k10_jurnal",
            ["timestamptz", "text", "uuid", "text", "text", "text", "text", "numeric", "uuid"],
            [
              "2098-06-15 09:00:00 Asia/Jakarta",
              "PERINTAH_PRODUKSI",
              chain.produksi.woId,
              "INT-001-KUNCI",
              "UJI_PERIODE_TERTUTUP",
              "hpp",
              "kas_bank",
              100,
              A.ACCOUNTING,
            ],
          ),
        ),
      "sudah dikunci",
      "AC-08",
    );
    assert.deepEqual(await snapshotLedger(), sebelumPosting,
      "AC-08: jurnal tersimpan saat posting ditolak");
    return `${pesanAktor} | ${pesan}`;
  });
  await client.query("rollback to savepoint int001_kunci");
  await client.query("release savepoint int001_kunci");

  // AC-10 — immutability dan pembalikan; jangan mengubah angka AC-01/AC-09.
  await catat("AC-10", "Jurnal tidak bisa diubah/dihapus; koreksi lewat jurnal pembalik", async () => {
    const jurnalId = chain.penjualan.jual.jurnal_id;
    const sebelum = await barisJurnal(jurnalId);
    const pesanUpdate = await harusGagal(
      () => client.query(
        "update public.detail_jurnal set debit = debit + 1 where jurnal_id = $1",
        [jurnalId],
      ),
      "tidak bisa diubah atau dihapus",
      "AC-10 update detail",
    );
    const pesanHapus = await harusGagal(
      () => client.query("delete from public.detail_jurnal where jurnal_id = $1", [jurnalId]),
      "tidak bisa diubah atau dihapus",
      "AC-10 hapus detail",
    );
    const pesanHeader = await harusGagal(
      () => client.query("update public.jurnal set sumber_nomor = 'UBAH' where id = $1", [jurnalId]),
      "tidak bisa diubah atau dihapus",
      "AC-10 update header",
    );
    assert.deepEqual(await barisJurnal(jurnalId), sebelum, "AC-10: jurnal asal berubah");
    const pembalik = await tanpaSesi(() =>
      qa(
        `select public.reverse_journal(
           $1::uuid, $2::timestamptz, $3::uuid, $4::text, $5::text, $6::uuid
         ) as hasil`,
        [
          jurnalId,
          "2041-05-20 10:00:00 Asia/Jakarta",
          randomUUID(),
          `INT-001-KOREKSI-${chain.tag}`,
          "UJI_PEMBATALAN",
          A.ACCOUNTING,
        ],
      ),
    );
    const balik = await barisJurnal(pembalik.hasil.jurnal_id);
    const asli = Object.fromEntries(sebelum.map((b) => [b.peran, b]));
    for (const baris of balik) {
      assert.equal(baris.debit, asli[baris.peran].kredit, "AC-10: debit pembalik salah");
      assert.equal(baris.kredit, asli[baris.peran].debit, "AC-10: kredit pembalik salah");
    }
    assert.deepEqual(await barisJurnal(jurnalId), sebelum, "AC-10: jurnal asal berubah setelah pembalikan");
    // Gross debit wajar bertambah: pembalik membalik sisi kredit jurnal asal.
    // Invariannya adalah pasangan asli+pembalik netto nol, bukan gross tetap.
    const nettoPasangan = await qa(
      `select coalesce(sum(d.debit - d.kredit), 0)::text as netto
       from public.detail_jurnal d
       where d.jurnal_id = any($1::uuid[])`,
      [[jurnalId, pembalik.hasil.jurnal_id]],
    );
    assert.equal(Number(nettoPasangan.netto), 0,
      "AC-10: jurnal asal dan pembalik tidak netto nol");
    const global = await qa(
      `select coalesce(sum(debit), 0)::text as debit,
              coalesce(sum(kredit), 0)::text as kredit
       from public.detail_jurnal`,
    );
    assert.equal(global.debit, global.kredit, "AC-10: neraca global tidak seimbang");
    return `${pesanUpdate.includes("tidak bisa diubah") ? "update ditolak" : ""}; ` +
      `${pesanHapus.includes("tidak bisa diubah") ? "hapus ditolak" : ""}; ` +
      `${pesanHeader.includes("tidak bisa diubah") ? "header ditolak" : ""}; 1 jurnal pembalik seimbang`;
  });

  const akhir = await snapshotLedger();
  assert.equal(uang(akhir.debit), uang(akhir.kredit), "Total debit/kredit akhir tidak sama");
  console.log(
    `\nRINGKASAN_INT001 ${JSON.stringify({
      debit: uang(akhir.debit),
      jurnal: akhir.jurnal,
      kredit: uang(akhir.kredit),
      detail: akhir.detail,
    })}`,
  );
  console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
} catch (error) {
  console.error(`\n[INT-001] GAGAL: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (transaksiAktif) {
    try {
      await client.query("rollback");
    } catch (error) {
      console.error(
        `\n[INT-001] GAGAL: rollback gagal: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exitCode = 1;
    }
  }
  await client.end().catch(() => {});
}

// Koneksi terpisah membuktikan bahwa rollback menghapus semua tulisan uji,
// termasuk bila rantai gagal di tengah jalan (AC-09 tidak boleh mewarisi residu).
if (awal) {
  const cek = new Client({ connectionString: DB_URL });
  try {
    await cek.connect();
    const { rows } = await cek.query(
      `select (select count(*)::int from public.jurnal) as jurnal,
              (select count(*)::int from public.detail_jurnal) as detail`,
    );
    const sisa = rows[0];
    console.log(`RESIDU_INT001 ${JSON.stringify(sisa)}`);
    if (sisa.jurnal !== awal.jurnal || sisa.detail !== awal.detail) {
      console.error(
        `\n[INT-001] GAGAL: residu setelah rollback — ` +
          `awal ${awal.jurnal}/${awal.detail}, akhir ${sisa.jurnal}/${sisa.detail}\n`,
      );
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(
      `\n[INT-001] GAGAL: cek residu gagal: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  } finally {
    await cek.end().catch(() => {});
  }
}
