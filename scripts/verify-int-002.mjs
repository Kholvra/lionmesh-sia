#!/usr/bin/env node
// INT-002 — rantai end-to-end dari db:reset + db:seed (AC-01 … AC-10).
//
// Prasyarat (di database lokal Supabase CLI):
//   pnpm db:reset && pnpm db:seed:local
// Jalankan: node scripts/verify-int-002.mjs
//
// Rantai yang dibuktikan (semua posting lewat RPC yang sudah ada):
//   SO (cek kredit + alokasi stok) → BOM/SPK → cek bahan kurang → permintaan
//   bahan (PR) → persetujuan → pemasok → PO → penerimaan → QC (stok + GR/IR)
//   → pemakaian bahan → TKL/overhead → hasil → QC → terima barang jadi → HPP
//   → alokasi lanjutan → surat jalan + HPP → faktur + jurnal penjualan
//   → payroll (draft, periksa, akrual, transfer, bayar) → laporan C-009.
//
// Skenario ilustratif D-51(g): 500 lembar kawat dipesan, stok awal 200, SPK
// 300 dengan 295 lulus / 5 reject dalam toleransi, satu karyawan lembur.
// Uang bukan fakta perusahaan: harga dan upah uji dipilih eksplisit di bawah
// dan HARAPAN dihitung tangan sebelum rantai berjalan (PT-02).
//
// Semua tulisan — termasuk fixture — berada dalam SATU transaksi dan di-rollback
// di finally. Dua putaran rantai dipisahkan savepoint agar AC-07 dapat
// membandingkan jumlah/total tanpa bergantung pada UUID acak. Tiga jalur gagal
// dan uji seed kosong juga memakai savepoint. Guard residu memakai koneksi
// terpisah dan gagal bila ada baris tertinggal.
//
// Batas: tidak menjalankan layar Next.js dan tidak menyentuh shared database.
// AC-05/AC-05 memakai src/core/ledger/report.ts atas baris ledger yang sama
// dengan kueri laporan C-009, bukan tabel modul.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { muatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi INT-002 hanya boleh berjalan pada database lokal.",
);

const A = {
  PENJUALAN: "f0080000-0000-4000-8100-000000000001",
  PENGIRIMAN: "f0080000-0000-4000-8100-000000000002",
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
const KARYAWAN_LEMBUR = "f0160000-0000-4000-8300-000000000001"; // Agus, PRODUKSI

const TGL_AWAL = "2041-05-01 09:00:00 Asia/Jakarta";
const TGL_SO = "2041-05-02";
const TGL_PR = "2041-05-18";
const TGL_TERIMA_BAHAN = "2041-05-20";
const TGL_PRODUKSI = "2041-05-21 09:00:00 Asia/Jakarta";
const TGL_TERIMA_FG = "2041-05-22 09:00:00 Asia/Jakarta";
const TGL_KIRIM = "2041-05-25";
const TGL_FAKTUR = "2041-05-26";
// Dua putaran memakai bulan berbeda: kode periode unik berformat YYYY-MM dan
// trigger anti-tumpang tindih melarang dua periode dengan rentang sama.
const PERIODE_RUN = {
  A: { kode: "2041-05", mulai: "2041-05-01", selesai: "2041-05-27" },
  B: { kode: "2041-06", mulai: "2041-06-01", selesai: "2041-06-27" },
};

// Fixture uji, dihitung tangan (PT-02) — tidak diambil dari hasil run.
const NILAI = {
  qtyPesan: 500,
  qtyAwal: 200,
  qtyProduksi: 300,
  qtyBahan: 306, // ceil(300 × 1 × (1 + 2% toleransi scrap))
  qtyLulus: 295,
  qtyReject: 5,
  qtyKirim: 295,
  hargaJual: 20000,
  hargaBahan: 9500,
  tarifKjk: 4290,
  jamKjk: 10,
  tarifOverhead: 100,
  dlhOverhead: 1,
  gajiPokok: 1000000,
  lembur: 200000,
  pph21: 100000,
  batasKredit: 50000000,
};
const DPP_SO = NILAI.qtyPesan * NILAI.hargaJual; // 10.000.000
const PPN_SO = DPP_SO * 0.11; // 1.100.000
const TOTAL_SO = DPP_SO + PPN_SO; // 11.100.000
const DPP_FAKTUR = NILAI.qtyKirim * NILAI.hargaJual; // 5.900.000
const PPN_FAKTUR = DPP_FAKTUR * 0.11; // 649.000
const TOTAL_FAKTUR = DPP_FAKTUR + PPN_FAKTUR; // 6.549.000
const NILAI_AWAL = NILAI.qtyAwal * 10000; // 2.000.000
const NILAI_BAHAN = NILAI.qtyBahan * NILAI.hargaBahan; // 2.907.000
const NILAI_TKL = NILAI.jamKjk * NILAI.tarifKjk; // 42.900
const NILAI_OVERHEAD = NILAI.dlhOverhead * NILAI.tarifOverhead; // 100
const NILAI_FG = NILAI.qtyLulus * 10000; // 2.950.000
const NILAI_HPP = NILAI.qtyKirim * 10000; // 2.950.000
const GAJI_NETO = NILAI.gajiPokok + NILAI.lembur - NILAI.pph21; // 1.100.000

// Tabel nilai yang diharapkan, ditulis sebelum rantai dijalankan (PT-02).
// Satuan: sen (rupiah × 100), mengikuti src/core/ledger/money.ts.
const HARAPAN = {
  status: {
    so: "TERKIRIM_SEBAGIAN",
    sj: "DIKIRIM",
    fp: "DITERBITKAN",
    pr: "DITERBITKAN",
    po: "DITERIMA",
    penerimaan: "QC_LULUS",
    wo: "SELESAI",
    payroll: "DIBAYAR",
  },
  riwayat: {
    so: ["BUAT", "VERIFIKASI", "CEK_STOK", "CEK_STOK", "KIRIM"],
    sj: ["BUAT", "KIRIM"],
    fp: ["BUAT", "TERBITKAN"],
    pr: ["BUAT", "PERIKSA", "SETUJUI", "PILIH_PEMASOK", "TERBITKAN"],
    po: ["BUAT", "TERIMA"],
    penerimaan: ["BUAT", "QC"],
    wo: [
      "BUAT", "CEK_BAHAN", "CEK_BAHAN", "AJUKAN_PEMBELIAN",
      "TERIMA_BAHAN", "MULAI", "CATAT_HASIL", "QC", "SELESAI",
    ],
    payroll: ["BUAT", "REKAP", "VALIDASI", "HITUNG", "PERIKSA", "SETUJUI", "BAYAR"],
  },
  neracaSaldo: {
    totalDebitCents: "1259900000",
    totalKreditCents: "1259900000",
    selisihCents: "0",
    peran: {
      barang_dalam_proses: "0",
      beban_gaji_admin: "110000000",
      gr_ir: "-490700000",
      hpp: "295000000",
      kas_bank: "-110000000",
      overhead_pabrik: "-10000",
      penjualan: "-590000000",
      persediaan_bahan: "0",
      persediaan_barang_jadi: "200000000",
      piutang_usaha: "654900000",
      ppn_keluaran: "-64900000",
      tenaga_kerja_langsung: "-4290000",
    },
  },
  labaRugi: {
    totalPendapatanCents: "590000000",
    totalBebanCents: "400700000",
    labaBersihCents: "189300000",
  },
  neraca: {
    totalAsetCents: "744900000",
    totalKewajibanCents: "490700000",
    selisihCents: "64900000", // ppn_keluaran tidak diklasifikasi C-009
    persediaanCents: "200000000",
    saldoStok: "2000000.00",
  },
};

const T8 = ["uuid", "bigint", "text", "text", "uuid", "text", "boolean", "boolean"];
const T10 = [
  "uuid", "uuid", "timestamptz", "text", "numeric", "numeric",
  "text", "uuid", "text", "uuid",
];
const TJ = [
  "timestamptz", "text", "uuid", "text", "text", "jsonb", "text", "uuid", "uuid",
];

const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const langkahRantai = [];
const jurnalDiperiksa = [];
const dokumenRantai = {};
const periodeDiverifikasi = [];

const muatModul = (nama) =>
  muatTs(`../src/core/ledger/${nama}.ts`, (spesifikasi) => {
    if (spesifikasi.endsWith("/money.ts")) return muatModul("money");
    if (spesifikasi.endsWith("/rules.ts")) return muatModul("rules");
    if (spesifikasi.endsWith("/report-types.ts")) return {}; // type-only
    throw new Error(`Impor core tak terduga: ${spesifikasi}`);
  }, import.meta.url);
const coreLaporan = muatModul("report");
const money = muatModul("money");
const sen = (nilai) => money.moneyToCents(String(nilai)).toString();
const senBertanda = (nilai) => money.moneyToCents(String(nilai), true).toString();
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
    "select id, nomor, status, versi, tipe, pembuat_id from public.dokumen where id = $1",
    [id],
  );
}

async function riwayat(dokumenId) {
  return q(
    `select aksi, status_asal, status_tujuan, actor_id, alasan, created_at
     from public.riwayat_status where dokumen_id = $1
     order by created_at, ctid`,
    [dokumenId],
  );
}

async function jumlahRiwayat(dokumenId) {
  return Number(
    (await qa(
      "select count(*)::int as jumlah from public.riwayat_status where dokumen_id = $1",
      [dokumenId],
    )).jumlah,
  );
}

async function statusDokumen(dokumenId) {
  return (await dokumen(dokumenId))?.status ?? null;
}

/** Satu langkah rantai: catat jurnal baru dan pastikan semuanya balance. */
async function langkah(label, jalankan) {
  const sebelum = new Set((await q("select id::text from public.jurnal")).map((j) => j.id));
  const hasil = await jalankan();
  const sesudah = await q(
    `select j.id::text as id,
            coalesce(sum(d.debit), 0)::text as debit,
            coalesce(sum(d.kredit), 0)::text as kredit
     from public.jurnal j left join public.detail_jurnal d on d.jurnal_id = j.id
     group by j.id`,
  );
  const baru = sesudah.filter((j) => !sebelum.has(j.id));
  for (const j of baru) {
    assert.equal(
      j.debit,
      j.kredit,
      `AC-04: jurnal ${j.id} pada langkah ${label} tidak balance`,
    );
  }
  langkahRantai.push({ label, jurnalBaru: baru.length });
  jurnalDiperiksa.push(...baru.map((j) => j.id));
  return hasil;
}
async function jumlahRiwayatGlobal() {
  return Number((await qa("select count(*)::int as jumlah from public.riwayat_status")).jumlah);
}

/** BUAT row is written by the creation RPC; snapshot the global count before it. */
async function harusRiwayatBuat(label, dokumenId, actorId, sebelum, status) {
  const sesudah = await jumlahRiwayatGlobal();
  assert.equal(
    sesudah - sebelum,
    1,
    `AC-03: ${label} menambah ${sesudah - sebelum} riwayat, diharapkan 1`,
  );
  const baris = (await riwayat(dokumenId))[0];
  assert.ok(baris, `AC-03: ${label} tidak punya riwayat BUAT`);
  assert.equal(baris.aksi, "BUAT", `AC-03: aksi ${label}`);
  assert.equal(baris.actor_id, actorId, `AC-03: aktor ${label}`);
  assert.ok(baris.created_at, `AC-03: ${label} tanpa waktu`);
  if (status) assert.equal(baris.status_tujuan, status, `AC-03: status ${label}`);
}

/** Satu transisi status = tepat satu baris riwayat dengan aktor dan waktu. */
async function transisi(label, dokumenId, actorId, aksi, ke, jalankan, jumlah = 1) {
  const sebelum = await jumlahRiwayat(dokumenId);
  const hasil = await jalankan();
  const sesudah = await jumlahRiwayat(dokumenId);
  assert.equal(
    sesudah - sebelum,
    jumlah,
    `AC-03: ${label} menambah ${sesudah - sebelum} riwayat, diharapkan ${jumlah}`,
  );
  const terakhir = await q(
    `select aksi, status_tujuan, actor_id, created_at
     from public.riwayat_status where dokumen_id = $1
     order by created_at desc, ctid desc limit $2`,
    [dokumenId, jumlah],
  );
  for (const baris of terakhir) {
    assert.ok(baris.actor_id, `AC-03: ${label} riwayat tanpa aktor`);
    assert.ok(baris.created_at, `AC-03: ${label} riwayat tanpa waktu`);
  }
  if (jumlah === 1 && aksi) {
    assert.equal(terakhir[0].aksi, aksi, `AC-03: aksi ${label}`);
    assert.equal(terakhir[0].actor_id, actorId, `AC-03: aktor ${label}`);
  }
  if (jumlah === 1 && ke) {
    assert.equal(terakhir[0].status_tujuan, ke, `AC-03: status ${label}`);
  }
  return hasil;
}

async function buatDokumenUji(tipe, actorId, nominal, tanggal, label) {
  const sebelum = await jumlahRiwayatGlobal();
  const hasil = await rpc("buat_dokumen", ["text", "uuid", "numeric", "date"], [
    tipe, actorId, nominal, tanggal,
  ]);
  const id = hasil.dokumen.id;
  await harusRiwayatBuat(`${label} BUAT`, id, actorId, sebelum, hasil.dokumen.status);
  return { id, nomor: hasil.dokumen.nomor };
}

async function postJurnal({ tanggal, tipe, id, nomor, pemicu, baris, actor }) {
  const hasil = await qa(
    `select public.post_journal($1::timestamptz, $2::text, $3::uuid, $4::text,
       $5::text, $6::jsonb, 'IDR', $7::uuid, null) as hasil`,
    [tanggal, tipe, id, nomor, pemicu, JSON.stringify(baris), actor],
  );
  assert.ok(hasil?.hasil?.jurnal_id, `post_journal ${tipe}/${pemicu} gagal`);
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

async function harusBaris(jurnalId, diharapkan, label) {
  const baris = await barisJurnal(jurnalId);
  for (const e of diharapkan) {
    const cocok = baris.find((b) => b.peran === e.peran);
    assert.ok(cocok, `${label}: akun ${e.peran} tidak ada`);
    assert.equal(uang(cocok.debit), uang(e.debit), `${label}: debit ${e.peran}`);
    assert.equal(uang(cocok.kredit), uang(e.kredit), `${label}: kredit ${e.peran}`);
  }
  const debit = baris.reduce((n, b) => n + uang(b.debit), 0);
  const kredit = baris.reduce((n, b) => n + uang(b.kredit), 0);
  assert.equal(debit, kredit, `${label}: jurnal tidak balance`);
  return baris;
}

const SNAPSHOT_SQL = `
  select
    (select count(*)::int from public.dokumen) as dokumen,
    (select count(*)::int from public.riwayat_status) as riwayat,
    (select count(*)::int from public.jurnal) as jurnal,
    (select count(*)::int from public.detail_jurnal) as detail,
    (select count(*)::int from public.mutasi_stok) as mutasi,
    (select count(*)::int from public.saldo_stok) as saldo,
    (select count(*)::int from public.pesanan) as pesanan,
    (select count(*)::int from public.pengiriman) as pengiriman,
    (select count(*)::int from public.faktur) as faktur,
    (select count(*)::int from public.permintaan_pembelian) as pr,
    (select count(*)::int from public.po) as po,
    (select count(*)::int from public.penerimaan) as penerimaan,
    (select count(*)::int from public.perintah_produksi) as wo,
    (select count(*)::int from public.pengeluaran_bahan) as pengeluaran,
    (select count(*)::int from public.hasil_produksi) as hasil,
    (select count(*)::int from public.periode_gaji) as periode_gaji,
    (select coalesce(sum(debit), 0)::text from public.detail_jurnal) as debit,
    (select coalesce(sum(kredit), 0)::text from public.detail_jurnal) as kredit,
    (select coalesce(sum(nilai), 0)::text from public.saldo_stok) as nilai_stok
`;

const KUNCI_SNAPSHOT = [
  "dokumen", "riwayat", "jurnal", "detail", "mutasi", "saldo", "pesanan",
  "pengiriman", "faktur", "pr", "po", "penerimaan", "wo", "pengeluaran",
  "hasil", "periode_gaji",
];

async function snapshot() {
  return qa(SNAPSHOT_SQL);
}

function selisihSnapshot(awal, akhir) {
  const hasil = {};
  for (const kunci of KUNCI_SNAPSHOT) hasil[kunci] = akhir[kunci] - awal[kunci];
  hasil.debit = uang(akhir.debit) - uang(awal.debit);
  hasil.kredit = uang(akhir.kredit) - uang(awal.kredit);
  hasil.nilai_stok = uang(akhir.nilai_stok) - uang(awal.nilai_stok);
  return hasil;
}

async function snapshotLedger() {
  return qa(
    `select (select count(*)::int from public.jurnal) as jurnal,
            (select count(*)::int from public.detail_jurnal) as detail,
            (select coalesce(sum(debit), 0)::text as debit from public.detail_jurnal),
            (select coalesce(sum(kredit), 0)::text as kredit from public.detail_jurnal)`,
  );
}

async function snapshotStok() {
  return qa(
    `select (select count(*)::int from public.mutasi_stok) as mutasi,
            (select count(*)::int from public.saldo_stok) as saldo,
            (select coalesce(sum(nilai), 0)::text from public.saldo_stok) as nilai`,
  );
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint int002_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint int002_gagal");
  await client.query("release savepoint int002_gagal");
  assert.ok(pesan.includes(potongan), `${label}: pesan "${pesan}" tidak memuat "${potongan}"`);
  return pesan;
}

/** auth.uid() dipakai GJ-004/005/006/007 — sesi nyata dibuat di sini. */
async function denganSesi(actorId, jalankan) {
  await client.query("savepoint int002_sesi");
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
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [actorId]);
    await client.query("select set_config('request.jwt.claim.role', 'authenticated', true)");
    await client.query("set local role authenticated");
    hasil = await jalankan();
  } catch (error) {
    galat = error;
  }
  if (galat) {
    await client.query("rollback to savepoint int002_sesi");
    await client.query("reset role");
    await client.query("release savepoint int002_sesi");
    throw galat;
  }
  await client.query("reset role");
  await client.query("release savepoint int002_sesi");
  return hasil;
}

/** RPC core (post_journal, k10, tutup_periode): tanpa klaim authenticated. */
/** `set local` bertahan sampai transaksi luar selesai — kosongkan tiap awal phase. */
async function bersihkanSesi() {
  await client.query("reset role");
  await client.query("select set_config('request.jwt.claims', '', true)");
  await client.query("select set_config('request.jwt.claim.sub', '', true)");
  await client.query("select set_config('request.jwt.claim.role', '', true)");
}

async function tanpaSesi(jalankan) {
  await client.query("savepoint int002_tanpa_sesi");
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
    await client.query("rollback to savepoint int002_tanpa_sesi");
    await client.query("release savepoint int002_tanpa_sesi");
    throw galat;
  }
  await client.query("release savepoint int002_tanpa_sesi");
  return hasil;
}

function kunci(tag, nama) {
  return `INT002-${tag}-${nama}-${randomUUID()}`;
}

async function cekSeed() {
  const versiRepo = readFileSync("supabase/seed-version", "utf8").trim();
  const meta = await qa(
    `select to_regclass('public._seed_meta') as tabel,
            (select count(*)::int from public._seed_meta) as jumlah,
            (select max(version) from public._seed_meta) as versi`,
  );
  if (!meta.tabel || meta.jumlah === 0 || meta.versi !== versiRepo) {
    throw new Error(
      `Data uji belum tersedia (seed ${meta.versi ?? "tidak ada"}, repo ${versiRepo}). ` +
      "Jalankan pnpm db:reset lalu pnpm db:seed terlebih dahulu.",
    );
  }
  const master = await qa(
    `select
       (select count(*)::int from public.profiles where id = any($1::uuid[])) as aktor,
       (select count(*)::int from public.akun where peran = any($2::text[])) as akun,
       (select count(*)::int from public.gudang where id = $3::uuid) as gudang,
       (select count(*)::int from public.satuan where id = $4::uuid) as satuan,
       (select count(*)::int from public.karyawan where id = $5::uuid) as karyawan,
       (select count(*)::int from public.konfigurasi_pajak where aktif) as pajak`,
    [
      Object.values(A),
      ["kas_bank", "piutang_usaha", "gr_ir", "hpp", "penjualan",
        "persediaan_bahan", "barang_dalam_proses", "persediaan_barang_jadi",
        "tenaga_kerja_langsung", "overhead_pabrik", "utang_gaji",
        "beban_gaji_admin", "ppn_keluaran"],
      GUDANG_UTAMA, SATUAN, KARYAWAN_LEMBUR,
    ],
  );
  if (
    master.aktor !== Object.keys(A).length || master.akun < 13 ||
    master.gudang !== 1 || master.satuan !== 1 ||
    master.karyawan !== 1 || master.pajak < 1
  ) {
    throw new Error(
      "Master rantai belum lengkap. Jalankan pnpm db:reset lalu pnpm db:seed terlebih dahulu.",
    );
  }
  return `seed ${meta.versi}, ${master.aktor} aktor, ${master.akun} akun, ${master.pajak} tarif pajak`;
}

async function produkUji(kode, tipe, actor) {
  return (await qa(
    `insert into public.produk (kode, nama, tipe, satuan_dasar_id, aktif, created_by, updated_by)
     values ($1, $2, $3, $4, true, $5, $5) returning id`,
    [kode, `Kawat uji INT-002 ${kode}`, tipe, SATUAN, actor],
  )).id;
}

async function pelangganUji(kode, batas) {
  return (await qa(
    `insert into public.pelanggan (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, $3, 'aktif') returning id`,
    [kode, `Pelanggan uji INT-002 ${kode}`, batas],
  )).id;
}

async function pemasokUji(kode) {
  return (await qa(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [`Pemasok uji INT-002 ${kode}`, A.PEMBELIAN],
  )).id;
}

async function bacaBaris() {
  return q(
    `select d.id::text as baris_id, d.debit::text, d.kredit::text,
            j.id::text as jurnal_id, j.tanggal::text, j.created_at::text as dibuat_pada,
            j.sumber_tipe, j.sumber_nomor, j.sumber_pemicu,
            a.id::text as akun_id, a.nomor as akun_nomor, a.nama as akun_nama, a.peran as akun_peran
     from public.detail_jurnal d
     join public.jurnal j on j.id = d.jurnal_id
     join public.akun a on a.id = d.akun_id`,
  ).then((baris) => baris.map((b) => ({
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
  })));
}

async function semuaBarisLedger() {
  return bacaBaris();
}

/** PR → PO → penerimaan tanpa QC. Dipakai rantai sukses dan jalur QC gagal. */
async function pengadaanHinggaPenerimaan({
  tag, produkId, supplierId, qty, harga, tanggal, woId = null,
}) {
  const pr = woId
    ? await rpc(
      "k10_ajukan_permintaan_bahan",
      ["uuid", "uuid", "uuid", "date", "jsonb", "text", "text"],
      [
        A.PRODUKSI, woId, GUDANG_UTAMA, tanggal,
        [{ produk_id: produkId, satuan_id: SATUAN, qty: String(qty) }],
        kunci(tag, "pr-bahan"), `Kebutuhan bahan kawat ${tag}`,
      ],
    )
    : await rpc(
      "ajukan_pr",
      ["uuid", "uuid", "date", "jsonb", "text"],
      [
        A.GUDANG, GUDANG_UTAMA, tanggal,
        [{ produk_id: produkId, satuan_id: SATUAN, qty: String(qty) }],
        `Permintaan uji INT-002 ${tag}`,
      ],
    );
  const prId = pr.permintaan_id;
  await transisi(`PR ${tag} PERIKSA`, prId, A.PEMBELIAN, "PERIKSA",
    "MENUNGGU_PERSETUJUAN", async () =>
      rpc("periksa_pr", ["uuid", "bigint", "uuid"], [prId, (await dokumen(prId)).versi, A.PEMBELIAN]));
  const woRiwayatSebelum = woId ? await jumlahRiwayat(woId) : null;
  await transisi(`PR ${tag} SETUJUI`, prId, A.MANAJEMEN, "SETUJUI", "DISETUJUI", async () => {
    const hasil = await rpc("setujui_dokumen", ["uuid", "bigint", "uuid"], [
      prId, (await dokumen(prId)).versi, A.MANAJEMEN,
    ]);
    if (woId) {
      const delta = (await jumlahRiwayat(woId)) - woRiwayatSebelum;
      assert.equal(delta, 1, `AC-03: WO ${woId} AJUKAN_PEMBELIAN menambah ${delta} riwayat`);
      const barisWo = (await riwayat(woId)).at(-1);
      assert.equal(barisWo.aksi, "AJUKAN_PEMBELIAN", "AC-03: aksi WO AJUKAN_PEMBELIAN");
      assert.equal(barisWo.actor_id, A.MANAJEMEN, "AC-03: aktor WO AJUKAN_PEMBELIAN");
      assert.equal(barisWo.status_tujuan, "MENUNGGU_PEMBELIAN");
      assert.ok(barisWo.created_at, "AC-03: waktu WO AJUKAN_PEMBELIAN");
    }
    return hasil;
  });
  const prItem = (await q(
    "select id from public.permintaan_pembelian_item where permintaan_id = $1", [prId],
  ))[0].id;
  await rpc("simpan_penawaran_harga", ["uuid", "uuid", "uuid", "numeric", "date", "uuid"], [
    prId, prItem, supplierId, harga, tanggal, A.PEMBELIAN,
  ]);
  await transisi(`PR ${tag} PILIH_PEMASOK`, prId, A.PEMBELIAN, "PILIH_PEMASOK",
    "PEMASOK_DITETAPKAN", async () =>
      rpc("tetapkan_pemasok_pr_dengan_alasan",
        ["uuid", "bigint", "uuid", "text", "uuid"],
        [prId, (await dokumen(prId)).versi, supplierId, null, A.PEMBELIAN]));
  const po = await transisi(`PR ${tag} TERBITKAN`, prId, A.PEMBELIAN, "TERBITKAN",
    "DITERBITKAN", async () =>
      rpc("terbitkan_po",
        ["uuid", "bigint", "jsonb", "date", "uuid"],
        [prId, (await dokumen(prId)).versi, [{ item_id: prItem, qty: String(qty) }], tanggal, A.PEMBELIAN]));
  const poId = po.po_id;
  const poDok = poId; // buat_po memakai dokumen.id sebagai po_id.
  const identitasPo = await qa(
    "select dokumen_id from public.po where dokumen_id = $1", [poDok],
  );
  assert.ok(identitasPo, `AC-01: PO untuk dokumen ${poDok} tidak ditemukan`);
  assert.equal(String(identitasPo.dokumen_id), String(poDok), "AC-01: identitas PO tidak cocok");
  const poItem = (await q("select id from public.po_item where po_id = $1", [poId]))[0].id;
  assert.equal((await dokumen(poDok)).status, "DITERBITKAN");
  assert.equal((await riwayat(poDok))[0]?.aksi, "BUAT", `PO ${tag} harus punya riwayat BUAT`);
  assert.equal((await riwayat(poDok))[0]?.actor_id, A.PEMBELIAN);
  const terima = await transisi(`PO ${tag} TERIMA`, poDok, A.GUDANG, "TERIMA", "DITERIMA", async () =>
    rpc("catat_penerimaan",
      ["uuid", "bigint", "uuid", "text", "jsonb", "date", "uuid"],
      [poId, (await dokumen(poDok)).versi, GUDANG_UTAMA, "PENUH",
        [{ po_item_id: poItem, qty_diterima: String(qty) }], tanggal, A.GUDANG]));
  const penerimaanId = terima.penerimaan_id;
  const penerimaanDok = penerimaanId; // catat_penerimaan memakai dokumen.id sebagai penerimaan_id.
  const identitasTerima = await qa(
    "select dokumen_id from public.penerimaan where dokumen_id = $1", [penerimaanId],
  );
  assert.ok(identitasTerima, `AC-01: penerimaan untuk dokumen ${penerimaanId} tidak ditemukan`);
  assert.equal(String(identitasTerima.dokumen_id), String(penerimaanId),
    "AC-01: identitas penerimaan tidak cocok");
  assert.equal((await dokumen(penerimaanDok)).status, "DITERIMA");
  assert.equal((await riwayat(penerimaanDok))[0]?.aksi, "BUAT", `Penerimaan ${tag} harus punya riwayat BUAT`);
  assert.equal((await riwayat(penerimaanDok))[0]?.actor_id, A.GUDANG);
  const itemId = (await q(
    "select id from public.penerimaan_item where penerimaan_id = $1", [penerimaanId],
  ))[0].id;
  return { penerimaanId, penerimaanDok, prId, prItem, poId, poDok, poItem, itemId };
}

async function verifikasiSo(soId, soDok, pelangganId, actorId) {
  // cekMelewatiBatasKredit() + hitungExposurePelanggan() dari modul PD-002.
  const exposure = await qa(
    `select
       (select coalesce(sum(sisa_piutang), 0)::text from public.faktur
         where pelanggan_id = $1 and status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')) as piutang,
       (select coalesce(sum(total), 0)::text from public.pesanan
         where pelanggan_id = $1 and id <> $2
           and status in ('VERIFIED', 'MENUNGGU_STOK', 'SIAP_KIRIM',
                          'TERKIRIM_SEBAGIAN', 'TERKIRIM')) as pesanan`,
    [pelangganId, soId],
  );
  const batas = Number((await qa(
    "select batas_kredit from public.pelanggan where id = $1", [pelangganId],
  )).batas_kredit);
  const total = Number((await qa(
    "select total from public.pesanan where id = $1", [soId],
  )).total);
  const overLimit = Number(exposure.piutang) + Number(exposure.pesanan) + total > batas;
  assert.equal(overLimit, false, `SO ${soId}: kredit seharusnya lolos`);
  await transisi(`SO ${soId} VERIFIKASI`, soDok, actorId, "VERIFIKASI", "VERIFIED", async () =>
    rpc("pindah_status_dokumen", T8, [
      soDok, (await dokumen(soDok)).versi, "VERIFIED", "VERIFIKASI", actorId, null, false, false,
    ]));
  await client.query(
    `update public.pesanan set status = 'VERIFIED', verified_by = $2,
     verified_at = now(), updated_by = $2 where id = $1`,
    [soId, actorId],
  );
  return { exposure, batas, total };
}

async function alokasi(soId, itemId, qty, actorId, label) {
  const tersedia = Number((await qa(
    `select coalesce(qty, 0)::text as qty from public.saldo_stok
     where produk_id = (select produk_id from public.pesanan_item where id = $1)
       and gudang_id = $2`, [itemId, GUDANG_UTAMA],
  ))?.qty ?? 0);
  const dipakai = Number((await qa(
    `select coalesce(sum(qty), 0)::text as qty from public.alokasi_stok
     where pesanan_item_id = $1 and status = 'teralokasi'`, [itemId],
  )).qty);
  assert.ok(qty <= tersedia - dipakai + 0.0001, `${label}: alokasi melebihi stok`);
  await client.query(
    `insert into public.alokasi_stok
       (pesanan_id, pesanan_item_id, produk_id, gudang_id, qty, status, created_by, updated_by)
     values ($1, $2, (select produk_id from public.pesanan_item where id = $2), $3,
             $4, 'teralokasi', $5, $5)`,
    [soId, itemId, GUDANG_UTAMA, qty, actorId],
  );
}

async function lepasAlokasi(itemId, qty, actorId) {
  await client.query(
    `update public.alokasi_stok set status = 'dilepas', updated_by = $3, updated_at = now()
     where id = (
       select id from public.alokasi_stok
       where pesanan_item_id = $1 and status = 'teralokasi' order by created_at, id limit 1
     ) and qty = $2`,
    [itemId, qty, actorId],
  );
}

/** Satu putaran rantai lengkap; assertions status/riwayat di dalamnya. */
async function jalankanRantai(tag) {
  await bersihkanSesi();
  const periodeUji = PERIODE_RUN[tag];
  assert.ok(periodeUji, `Periode payroll untuk run ${tag} tidak terdaftar`);
  const fg = await produkUji(`${tag}-FG`, "barang_jadi", A.PRODUKSI);
  const bahan = await produkUji(`${tag}-BAHAN`, "bahan", A.PRODUKSI);
  const pelanggan = await pelangganUji(`${tag}-PLG`, NILAI.batasKredit);
  const supplier = await pemasokUji(`${tag}-SUP`);

  const awal = await langkah("stok awal kawat jadi", async () => {
    const mutasi = await rpc("catat_mutasi_stok", T10, [
      fg, GUDANG_UTAMA, TGL_AWAL, "MASUK", NILAI.qtyAwal, 10000,
      "MANUAL", randomUUID(), `Stok awal kawat uji ${tag}`, A.GUDANG,
    ]);
    assert.equal(uang(mutasi.nilai), NILAI_AWAL, "stok awal 200 × 10.000");
    const j = await postJurnal({
      tanggal: TGL_AWAL, tipe: "PENERIMAAN_BARANG", id: randomUUID(),
      nomor: `INT002-${tag}-SALDO-AWAL`, pemicu: "SALDO_AWAL_INT002",
      baris: [
        { akun_peran: "persediaan_barang_jadi", debit: String(NILAI_AWAL), kredit: "0" },
        { akun_peran: "gr_ir", debit: "0", kredit: String(NILAI_AWAL) },
      ],
      actor: A.QC,
    });
    await harusBaris(j.jurnal_id, [
      { peran: "persediaan_barang_jadi", debit: NILAI_AWAL, kredit: 0 },
      { peran: "gr_ir", debit: 0, kredit: NILAI_AWAL },
    ], "saldo awal");
    return mutasi;
  });

  const soDok = await buatDokumenUji("SO", A.PENJUALAN, TOTAL_SO, TGL_SO, `SO ${tag}`);
  dokumenRantai.so = soDok.id;
  const so = (await qa(
    `insert into public.pesanan
       (dokumen_id, nomor, tanggal, pelanggan_id, termin_hari, status,
        nilai_kotor, diskon_total, dpp, ppn, total, tarif_ppn, created_by, updated_by)
     values ($1, $2, $3, $4, 30, 'DRAFT', $5, 0, $5, $6, $7, 0.1100, $8, $8)
     returning id`,
    [soDok.id, soDok.nomor, TGL_SO, pelanggan, DPP_SO, PPN_SO, TOTAL_SO, A.PENJUALAN],
  )).id;
  const soItem = (await qa(
    `insert into public.pesanan_item
       (pesanan_id, produk_id, urutan, qty, harga_satuan, diskon_persen,
        nilai_kotor, diskon_nilai, dpp, ppn, total)
     values ($1, $2, 1, $3, $4, 0, $5, 0, $5, $6, $7) returning id`,
    [so, fg, NILAI.qtyPesan, NILAI.hargaJual, DPP_SO, PPN_SO, TOTAL_SO],
  )).id;

  const kredit = await langkah("cek kredit pesanan", async () =>
    verifikasiSo(so, soDok.id, pelanggan, A.MANAJEMEN));
  assert.equal(kredit.total, TOTAL_SO);

  await langkah("cek stok awal (alokasi 200)", async () => {
    await alokasi(so, soItem, NILAI.qtyAwal, A.GUDANG, "alokasi awal");
    await transisi(`SO ${tag} CEK_STOK parsial`, soDok.id, A.GUDANG, "CEK_STOK",
      "MENUNGGU_STOK", async () =>
        rpc("pindah_status_dokumen", T8, [
          soDok.id, (await dokumen(soDok.id)).versi, "MENUNGGU_STOK", "CEK_STOK",
          A.GUDANG, null, false, false,
        ]));
    await client.query("update public.pesanan set status = 'MENUNGGU_STOK' where id = $1", [so]);
  });

  const bom = await langkah("BOM dan perintah produksi", async () => {
    const v = await rpc("k10_simpan_versi_bom",
      ["uuid", "uuid", "date", "numeric", "numeric", "jsonb", "text"],
      [A.PRODUKSI, fg, "2041-05-01", 2, 2,
        [{ komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 }],
        kunci(tag, "bom")]);
    const riwayatSebelum = await jumlahRiwayatGlobal();
    const wo = await rpc("k10_buat_spk",
      ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
      [A.PRODUKSI, fg, v.versi_id, GUDANG_UTAMA, "2041-05-20", "2041-05-30",
        NILAI.qtyProduksi, kunci(tag, "wo")]);
    return { ...wo, riwayatSebelum };
  });
  const woId = bom.wo_id;
  const woDok = woId; // k10_buat_spk memakai dokumen.id sebagai wo_id.
  const identitasWo = await qa(
    "select dokumen_id from public.perintah_produksi where dokumen_id = $1", [woDok],
  );
  assert.ok(identitasWo, `AC-01: perintah_produksi untuk dokumen ${woDok} tidak ditemukan`);
  assert.equal(String(identitasWo.dokumen_id), String(woDok), "AC-01: identitas WO tidak cocok");
  dokumenRantai.wo = woDok;
  await harusRiwayatBuat(`WO ${tag} BUAT`, woDok, A.PRODUKSI,
    bom.riwayatSebelum, "DIRENCANAKAN");

  const cekBahan = await langkah("cek kebutuhan bahan (kurang)", async () => {
    const hasil = await transisi(`WO ${tag} CEK_BAHAN`, woDok, A.GUDANG, null, null, async () =>
      rpc("k10_cek_bahan_spk", ["uuid", "uuid", "text"], [A.GUDANG, woId, kunci(tag, "cek-bahan")]), 2);
    assert.equal(hasil.status, "BAHAN_KURANG");
    return hasil;
  });
  assert.equal(Number(cekBahan.komponen.find((b) => b.produk_id === bahan).kebutuhan), NILAI.qtyBahan);

  const pengadaan = await langkah("kebutuhan bahan → PR → PO → penerimaan", async () =>
    pengadaanHinggaPenerimaan({
      tag, produkId: bahan, supplierId: supplier, qty: NILAI.qtyBahan,
      harga: NILAI.hargaBahan, tanggal: TGL_PR, woId,
    }));
  dokumenRantai.pr = pengadaan.prId;
  dokumenRantai.po = pengadaan.poDok;
  dokumenRantai.penerimaan = pengadaan.penerimaanDok;


  await langkah("QC penerimaan: stok bahan masuk", async () => {
    const qc = await transisi(`Penerimaan ${tag} QC`, pengadaan.penerimaanDok,
      A.QC, "QC", "QC_LULUS", async () =>
        rpc("catat_qc_penerimaan",
          ["uuid", "bigint", "jsonb", "timestamptz", "uuid"],
          [pengadaan.penerimaanId, (await dokumen(pengadaan.penerimaanDok)).versi,
            [{ penerimaan_item_id: pengadaan.itemId, qty_lulus: String(NILAI.qtyBahan) }],
            `${TGL_TERIMA_BAHAN} 08:00:00+00`, A.QC]));
    assert.equal(qc.status, "QC_LULUS");
    assert.ok(qc.jurnal_id, "QC lulus wajib memposting jurnal");
    await harusBaris(qc.jurnal_id, [
      { peran: "persediaan_bahan", debit: NILAI_BAHAN, kredit: 0 },
      { peran: "gr_ir", debit: 0, kredit: NILAI_BAHAN },
    ], "QC penerimaan");
    const saldo = await qa(
      `select qty::text, nilai::text from public.saldo_stok
       where produk_id = $1 and gudang_id = $2`, [bahan, GUDANG_UTAMA],
    );
    assert.equal(Number(saldo.qty), NILAI.qtyBahan);
    assert.equal(uang(saldo.nilai), NILAI_BAHAN);
  });

  await langkah("terima bahan untuk SPK", async () =>
    transisi(`WO ${tag} TERIMA_BAHAN`, woDok, A.GUDANG, "TERIMA_BAHAN",
      "BAHAN_SIAP", async () =>
        rpc("k10_pindah_status_spk",
          ["uuid", "uuid", "bigint", "text", "text", "text", "text"],
          [A.GUDANG, woId, null, "BAHAN_SIAP", "TERIMA_BAHAN",
            kunci(tag, "terima-bahan"), null])));

  const keluar = await langkah("pemakaian bahan", async () =>
    transisi(`WO ${tag} MULAI`, woDok, A.GUDANG, "MULAI", "BERJALAN", async () =>
      rpc("k10_keluarkan_bahan",
        ["uuid", "uuid", "uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text"],
        [A.GUDANG, woId, bahan, SATUAN, GUDANG_UTAMA, NILAI.qtyBahan,
          TGL_PRODUKSI, kunci(tag, "keluar-bahan"), `Pemakaian kawat ${tag}`])));
  assert.equal(uang(keluar.nilai_keluar), NILAI_BAHAN);
  await harusBaris(keluar.jurnal_id, [
    { peran: "barang_dalam_proses", debit: NILAI_BAHAN, kredit: 0 },
    { peran: "persediaan_bahan", debit: 0, kredit: NILAI_BAHAN },
  ], "pemakaian bahan");
  await rpc("k10_konfirmasi_pemakaian", ["uuid", "uuid", "uuid", "numeric", "text", "text"],
    [A.PRODUKSI, woId, keluar.pengeluaran_id, 0, kunci(tag, "konfirmasi"), `Konfirmasi ${tag}`]);

  const biaya = await langkah("TKL, overhead, dan hasil", async () => {
    const kjk = await rpc("k10_catat_kjk",
      ["uuid", "uuid", "uuid", "date", "numeric", "numeric", "text", "text"],
      [A.PRODUKSI, woId, KARYAWAN_LEMBUR, "2041-05-21", NILAI.jamKjk,
        NILAI.tarifKjk, kunci(tag, "kjk"), `Lembur kawat ${tag}`]);
    await rpc("k10_tetapkan_tarif_overhead",
      ["uuid", "date", "numeric", "numeric", "text", "text"],
      [A.ACCOUNTING, "2041-01-01", NILAI.tarifOverhead, 1000,
        kunci(tag, "tarif-overhead"), `Tarif uji ${tag}`]);
    const tkl = await rpc("k10_bebankan_tkl", ["uuid", "uuid", "uuid[]", "timestamptz", "text"],
      [A.ACCOUNTING, woId, [kjk.kartu_id], TGL_PRODUKSI, kunci(tag, "tkl")]);
    assert.equal(uang(tkl.total), NILAI_TKL);
    await harusBaris(tkl.jurnal_ids[0], [
      { peran: "barang_dalam_proses", debit: NILAI_TKL, kredit: 0 },
      { peran: "tenaga_kerja_langsung", debit: 0, kredit: NILAI_TKL },
    ], "TKL");
    const overhead = await rpc("k10_bebankan_overhead",
      ["uuid", "uuid", "numeric", "timestamptz", "text"],
      [A.ACCOUNTING, woId, NILAI.dlhOverhead, TGL_PRODUKSI, kunci(tag, "overhead")]);
    assert.equal(uang(overhead.nominal), NILAI_OVERHEAD);
    await harusBaris(overhead.jurnal_id, [
      { peran: "barang_dalam_proses", debit: NILAI_OVERHEAD, kredit: 0 },
      { peran: "overhead_pabrik", debit: 0, kredit: NILAI_OVERHEAD },
    ], "overhead");
    const hasil = await transisi(`WO ${tag} CATAT_HASIL`, woDok, A.PRODUKSI,
      "CATAT_HASIL", "HASIL_DICATAT", async () =>
        rpc("k10_catat_hasil",
          ["uuid", "uuid", "integer", "numeric", "text", "timestamptz", "text"],
          [A.PRODUKSI, woId, 1, NILAI.qtyProduksi, kunci(tag, "hasil"),
            TGL_PRODUKSI, `Hasil produksi ${tag}`]));
    return { hasil, tkl, overhead };
  });

  const kunciQc = kunci(tag, "qc-produksi");
  const qcProduksi = await langkah("QC produksi (295 lulus / 5 reject)", async () => {
    const hasil = await transisi(`WO ${tag} QC`, woDok, A.QC, "QC", "QC_PASSED", async () =>
      rpc("k10_catat_qc",
        ["uuid", "uuid", "uuid", "numeric", "numeric", "numeric", "text", "text"],
        [A.QC, biaya.hasil.hasil_id, woId, NILAI.qtyLulus, 0, NILAI.qtyReject,
          kunciQc, `QC kawat ${tag}`]));
    assert.equal(hasil.keputusan, "QC_PASSED");
    assert.equal(uang(hasil.kerugian_abnormal), 0, "5 reject dalam toleransi 2% (6 unit)");
    assert.equal(uang(hasil.nilai_per_unit_baik), 10000);
    assert.equal(hasil.jurnal_id, null, "tidak ada kerugian abnormal");
    return hasil;
  });

  const terimaFg = await langkah("hasil → barang jadi", async () => {
    const terima = await transisi(`WO ${tag} SELESAI`, woDok, A.GUDANG, "SELESAI",
      "SELESAI", async () =>
        rpc("k10_terima_barang_jadi",
          ["uuid", "uuid", "uuid", "numeric", "timestamptz", "text", "text", "text"],
          [A.GUDANG, woId, GUDANG_UTAMA, NILAI.qtyLulus, TGL_TERIMA_FG,
            kunciQc, kunci(tag, "terima-fg"), `Terima kawat jadi ${tag}`]));
    assert.equal(uang(terima.nilai), NILAI_FG);
    await harusBaris(terima.jurnal_id, [
      { peran: "persediaan_barang_jadi", debit: NILAI_FG, kredit: 0 },
      { peran: "barang_dalam_proses", debit: 0, kredit: NILAI_FG },
    ], "terima barang jadi");
    return terima;
  });

  const hpp = await langkah("HPP final", async () => {
    const hasil = await rpc("k10_hitung_hpp_final", ["uuid", "uuid", "text"],
      [A.ACCOUNTING, woId, kunci(tag, "hpp-final")]);
    assert.equal(uang(hasil.total_hpp), NILAI_FG);
    assert.equal(uang(hasil.hpp_per_unit), 10000);
    assert.equal(hasil.jurnal_id, null, "WIP sudah nol setelah penerimaan");
    return hasil;
  });

  await langkah("alokasi lanjutan setelah produksi", async () => {
    await alokasi(so, soItem, NILAI.qtyLulus, A.GUDANG, "alokasi produksi");
    await transisi(`SO ${tag} CEK_STOK penuh`, soDok.id, A.GUDANG, "CEK_STOK",
      "SIAP_KIRIM", async () =>
        rpc("pindah_status_dokumen", T8, [
          soDok.id, (await dokumen(soDok.id)).versi, "SIAP_KIRIM", "CEK_STOK",
          A.GUDANG, null, false, false,
        ]));
    await client.query("update public.pesanan set status = 'SIAP_KIRIM' where id = $1", [so]);
  });

  const sjDok = await buatDokumenUji("SJ", A.PENGIRIMAN, null, TGL_KIRIM, `SJ ${tag}`);
  dokumenRantai.sj = sjDok.id;
  const sj = (await qa(
    `insert into public.pengiriman
       (dokumen_id, nomor, pesanan_id, tanggal_pengiriman, status, created_by, updated_by)
     values ($1, $2, $3, $4, 'DRAFT', $5, $5) returning id`,
    [sjDok.id, sjDok.nomor, so, TGL_KIRIM, A.PENGIRIMAN],
  )).id;
  const sjItem = (await qa(
    `insert into public.pengiriman_item
       (pengiriman_id, pesanan_item_id, produk_id, gudang_id, qty)
     values ($1, $2, $3, $4, $5) returning id`,
    [sj, soItem, fg, GUDANG_UTAMA, NILAI.qtyKirim],
  )).id;

  await langkah("surat jalan + HPP", async () => {
    await transisi(`SJ ${tag} KIRIM`, sjDok.id, A.PENGIRIMAN, "KIRIM", "DIKIRIM", async () =>
      rpc("pindah_status_dokumen", T8, [
        sjDok.id, (await dokumen(sjDok.id)).versi, "DIKIRIM", "KIRIM",
        A.PENGIRIMAN, null, false, false,
      ]));
    const mutasi = await rpc("catat_mutasi_stok", T10, [
      fg, GUDANG_UTAMA, `${TGL_KIRIM} 09:00:00 Asia/Jakarta`, "KELUAR",
      NILAI.qtyKirim, null, "PENGIRIMAN", sj, null, A.PENGIRIMAN,
    ]);
    assert.equal(uang(mutasi.nilai), NILAI_HPP, "295 × 10.000 harga rata");
    const j = await postJurnal({
      tanggal: `${TGL_KIRIM} 09:00:00 Asia/Jakarta`, tipe: "PENGIRIMAN", id: sj,
      nomor: sjDok.nomor, pemicu: "KIRIM_PENGIRIMAN",
      baris: [
        { akun_peran: "hpp", debit: String(NILAI_HPP), kredit: "0" },
        { akun_peran: "persediaan_barang_jadi", debit: "0", kredit: String(NILAI_HPP) },
      ],
      actor: A.PENGIRIMAN,
    });
    await harusBaris(j.jurnal_id, [
      { peran: "hpp", debit: NILAI_HPP, kredit: 0 },
      { peran: "persediaan_barang_jadi", debit: 0, kredit: NILAI_HPP },
    ], "HPP pengiriman");
    await client.query("update public.pengiriman set jurnal_hpp_id = $2 where id = $1", [sj, j.jurnal_id]);
    await lepasAlokasi(soItem, NILAI.qtyLulus, A.GUDANG);
    await transisi(`SO ${tag} KIRIM`, soDok.id, A.PENGIRIMAN, "KIRIM",
      "TERKIRIM_SEBAGIAN", async () =>
        rpc("pindah_status_dokumen", T8, [
          soDok.id, (await dokumen(soDok.id)).versi, "TERKIRIM_SEBAGIAN", "KIRIM",
          A.PENGIRIMAN, null, false, false,
        ]));
    await client.query(
      "update public.pesanan set status = 'TERKIRIM_SEBAGIAN' where id = $1", [so],
    );
    return { sjItem };
  });

  const fpDok = await buatDokumenUji("FP", A.ACCOUNTING, TOTAL_FAKTUR, TGL_FAKTUR, `FP ${tag}`);
  dokumenRantai.fp = fpDok.id;
  const fp = (await qa(
    `insert into public.faktur
       (dokumen_id, nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, 30, ($6::date + 30), $7, 0.1100, $8, $9,
             $9, 'DRAFT', $10, $10) returning id`,
    [fpDok.id, fpDok.nomor, sj, so, pelanggan, TGL_FAKTUR, DPP_FAKTUR,
      PPN_FAKTUR, TOTAL_FAKTUR, A.ACCOUNTING],
  )).id;
  await client.query(
    `insert into public.faktur_item
       (faktur_id, pengiriman_item_id, pesanan_item_id, produk_id, qty,
        harga_satuan, diskon_persen, nilai_kotor, nilai_diskon, dpp, ppn, total)
     values ($1, $2, $3, $4, $5, $6, 0, $7, 0, $7, $8, $9)`,
    [fp, sjItem, soItem, fg, NILAI.qtyKirim, NILAI.hargaJual,
      DPP_FAKTUR, PPN_FAKTUR, TOTAL_FAKTUR],
  );

  await langkah("faktur + jurnal penjualan", async () => {
    const j = await postJurnal({
      tanggal: `${TGL_FAKTUR} 09:00:00 Asia/Jakarta`, tipe: "FAKTUR", id: fp,
      nomor: fpDok.nomor, pemicu: "TERBITKAN_FAKTUR",
      baris: [
        { akun_peran: "piutang_usaha", debit: String(TOTAL_FAKTUR), kredit: "0" },
        { akun_peran: "penjualan", debit: "0", kredit: String(DPP_FAKTUR) },
        { akun_peran: "ppn_keluaran", debit: "0", kredit: String(PPN_FAKTUR) },
      ],
      actor: A.ACCOUNTING,
    });
    await harusBaris(j.jurnal_id, [
      { peran: "piutang_usaha", debit: TOTAL_FAKTUR, kredit: 0 },
      { peran: "penjualan", debit: 0, kredit: DPP_FAKTUR },
      { peran: "ppn_keluaran", debit: 0, kredit: PPN_FAKTUR },
    ], "faktur penjualan");
    await transisi(`FP ${tag} TERBITKAN`, fpDok.id, A.ACCOUNTING, "TERBITKAN",
      "DITERBITKAN", async () =>
        rpc("pindah_status_dokumen", T8, [
          fpDok.id, (await dokumen(fpDok.id)).versi, "DITERBITKAN", "TERBITKAN",
          A.ACCOUNTING, null, false, false,
        ]));
    await client.query(
      "update public.faktur set status = 'DITERBITKAN', jurnal_id = $2 where id = $1",
      [fp, j.jurnal_id],
    );
    return j;
  });

  const payroll = await langkah("payroll: draft → periksa → akrual → transfer", async () => {
    const dok = await buatDokumenUji("PERIODE_GAJI", A.HR, GAJI_NETO,
      periodeUji.mulai, `Payroll ${tag}`);
    dokumenRantai.payroll = dok.id;
    const periode = (await qa(
      `insert into public.periode_gaji
         (dokumen_id, kode, nama, tanggal_mulai, tanggal_selesai, created_by, updated_by)
       values ($1, $2, $3, $4::date, $5::date, $6, $6) returning id`,
      [dok.id, periodeUji.kode, `Periode gaji uji INT-002 ${tag}`,
        periodeUji.mulai, periodeUji.selesai, A.HR],
    )).id;
    const kodeTersimpan = (await qa(
      "select kode from public.periode_gaji where id = $1", [periode],
    )).kode;
    assert.equal(kodeTersimpan, periodeUji.kode, `AC-01: kode periode ${tag}`);
    periodeDiverifikasi.push(kodeTersimpan);
    await transisi(`Payroll ${tag} REKAP`, dok.id, A.HR, "REKAP", "REKAP", async () =>
      rpc("pindah_status_dokumen", T8, [
        dok.id, (await dokumen(dok.id)).versi, "REKAP", "REKAP", A.HR, null, false, false,
      ]));
    await transisi(`Payroll ${tag} VALIDASI`, dok.id, A.HR, "VALIDASI",
      "TERVALIDASI", async () =>
        rpc("pindah_status_dokumen", T8, [
          dok.id, (await dokumen(dok.id)).versi, "TERVALIDASI", "VALIDASI",
          A.HR, null, false, false,
        ]));
    const karyawan = await qa(
      "select id, nik, nama, departemen_id from public.karyawan where id = $1",
      [KARYAWAN_LEMBUR],
    );
    const departemen = (await qa(
      "select nama from public.departemen where id = $1", [karyawan.departemen_id],
    )).nama;
    await transisi(`Payroll ${tag} HITUNG`, dok.id, A.HR, "HITUNG",
      "DRAFT_TERHITUNG", async () => {
        return denganSesi(A.HR, () =>
          rpc("simpan_draft_payroll", ["uuid", "jsonb", "jsonb", "jsonb"], [
            periode,
            { kode: `INT002-${tag}`, sumber: "fixture-rantai-end-to-end" },
            [],
            JSON.stringify([{
              karyawan_id: karyawan.id,
              nama: karyawan.nama,
              nik: karyawan.nik,
              departemen,
              perlu_penyesuaian_tahunan: false,
              komponen: [
                { kode: "GAJI_POKOK", label: "Gaji pokok", jenis: "tambah",
                  nilai: String(NILAI.gajiPokok), nilai_mentah: `${NILAI.gajiPokok}.0000`,
                  dasar: "fixture INT-002", versi_tarif: `INT002-${tag}` },
                { kode: "LEMBUR", label: "Lembur kawat", jenis: "tambah",
                  nilai: String(NILAI.lembur), nilai_mentah: `${NILAI.lembur}.0000`,
                  dasar: "fixture INT-002", versi_tarif: `INT002-${tag}` },
                { kode: "PPH21", label: "PPh 21", jenis: "kurang",
                  nilai: String(NILAI.pph21), nilai_mentah: `${NILAI.pph21}.0000`,
                  dasar: "fixture INT-002", versi_tarif: `INT002-${tag}` },
              ],
            }]),
          ]));
      });
    await transisi(`Payroll ${tag} PERIKSA`, dok.id, A.ACCOUNTING, "PERIKSA",
      "DIPERIKSA", async () => {
        return denganSesi(A.ACCOUNTING, () =>
          rpc("periksa_payroll", ["uuid", "text"], [periode, `Diperiksa uji ${tag}`]));
      });
    const neto = Number((await tanpaSesi(() =>
      qa("select public.gj006_neto($1::uuid, $2::uuid) as neto", [periode, KARYAWAN_LEMBUR]),
    )).neto);
    assert.equal(neto, GAJI_NETO, "gaji pokok + lembur − PPh 21");
    const akrual = await transisi(`Payroll ${tag} SETUJUI`, dok.id, A.DIREKSI,
      "SETUJUI", "DISETUJUI", async () => {
        return denganSesi(A.DIREKSI, () =>
          rpc("gj007_akrual_payroll", ["uuid", "text", "jsonb"], [
            periode, `Disetujui uji ${tag}`, [
              { akun_peran: "beban_gaji_admin", debit: String(GAJI_NETO), kredit: "0" },
              { akun_peran: "utang_gaji", debit: "0", kredit: String(GAJI_NETO) },
            ],
          ]));
      });
    await harusBaris(akrual.jurnal_id, [
      { peran: "beban_gaji_admin", debit: GAJI_NETO, kredit: 0 },
      { peran: "utang_gaji", debit: 0, kredit: GAJI_NETO },
    ], "akrual payroll");
    await transisi(`Payroll ${tag} BAYAR`, dok.id, A.FINANCE, "BAYAR",
      "DIBAYAR", async () => {
        const hasil = await denganSesi(A.FINANCE, () =>
          rpc("kirim_batch_gaji",
            ["uuid", "text", "text", "text", "integer", "jsonb"],
            [periode, `uji://int002/${tag}.pdf`, "bukti.pdf", "application/pdf", 1,
              JSON.stringify([{
                karyawan_id: karyawan.id, status: "DIBAYAR", referensi: `INT002-BAYAR-${tag}`,
              }])]));
        assert.equal((await dokumen(dok.id)).status, "DIBAYAR");
        return hasil;
      });
    const transfer = await qa(
      `select pc.id::text, pc.referensi, t.nominal::text as nominal
       from public.percobaan_transfer_gaji pc
       join public.transfer_gaji t on t.id = pc.transfer_gaji_id
       where t.periode_gaji_id = $1 and pc.status = 'DIBAYAR'`,
      [periode],
    );
    assert.ok(transfer, "Tidak ada transfer gaji berhasil");
    assert.equal(uang(transfer.nominal), GAJI_NETO);
    const bayar = await postJurnal({
      tanggal: `${periodeUji.selesai} 10:00:00 Asia/Jakarta`,
      tipe: "PEMBAYARAN_GAJI", id: transfer.id, nomor: transfer.referensi,
      pemicu: "BAYAR_GAJI", actor: A.FINANCE,
      baris: [
        { akun_peran: "utang_gaji", debit: transfer.nominal, kredit: "0" },
        { akun_peran: "kas_bank", debit: "0", kredit: transfer.nominal },
      ],
    });
    await harusBaris(bayar.jurnal_id, [
      { peran: "utang_gaji", debit: GAJI_NETO, kredit: 0 },
      { peran: "kas_bank", debit: 0, kredit: GAJI_NETO },
    ], "pembayaran gaji");
    return { akrual, bayar, dokumenId: dok.id, periodeId: periode };
  });

  return {
    awal, bom, fg, bahan, customer: pelanggan, supplier, hpp, keluar,
    pengadaan, payroll, sj, so, terimaFg, qcProduksi,
  };
}

// ---------------------------------------------------------------------------
// Pembuktian AC
// ---------------------------------------------------------------------------

async function cekStatusDanRiwayat() {
  for (const [kunciDokumen, status] of Object.entries(HARAPAN.status)) {
    const id = dokumenRantai[kunciDokumen];
    assert.ok(id, `dokumen ${kunciDokumen} tidak tercatat`);
    assert.equal((await dokumen(id)).status, status, `status akhir ${kunciDokumen}`);
  }
  for (const [kunciDokumen, aksi] of Object.entries(HARAPAN.riwayat)) {
    const id = dokumenRantai[kunciDokumen];
    const actual = (await riwayat(id)).map((r) => r.aksi);
    assert.deepEqual(actual, aksi,
      `riwayat ${kunciDokumen}: ${JSON.stringify(actual)} != ${JSON.stringify(aksi)}`);
    const baris = await riwayat(id);
    for (const r of baris) {
      assert.ok(r.actor_id && r.created_at, `riwayat ${kunciDokumen} tanpa aktor/waktu`);
      assert.ok(r.status_tujuan, `riwayat ${kunciDokumen} tanpa status tujuan`);
    }
  }
}

async function cekLaporan() {
  const baris = await semuaBarisLedger();
  const nr = coreLaporan.hitungNeracaSaldo(baris);
  assert.equal(nr.selisihCents, HARAPAN.neracaSaldo.selisihCents, "AC-05: neraca saldo");
  assert.ok(nr.seimbang, "AC-05: neraca saldo tidak seimbang");
  assert.equal(nr.totalDebitCents, HARAPAN.neracaSaldo.totalDebitCents, "AC-05: total debit");
  assert.equal(nr.totalKreditCents, HARAPAN.neracaSaldo.totalKreditCents, "AC-05: total kredit");
  const dBawah = await qa(
    `select coalesce(sum(case when neto > 0 then neto else 0 end), 0)::text as debit,
            coalesce(sum(case when neto < 0 then -neto else 0 end), 0)::text as kredit
     from (select sum(debit - kredit) as neto from public.detail_jurnal group by akun_id) x`,
  );
  assert.equal(sen(dBawah.debit), HARAPAN.neracaSaldo.totalDebitCents, "AC-05: net SQL debit");
  assert.equal(sen(dBawah.kredit), HARAPAN.neracaSaldo.totalKreditCents, "AC-05: net SQL kredit");

  const peranDb = Object.fromEntries(
    (await q(
      `select a.peran, coalesce(sum(case when d.akun_id is not null then d.debit - d.kredit else 0 end), 0)::text as neto
       from public.akun a left join public.detail_jurnal d on d.akun_id = a.id
       group by a.peran`,
    )).map((r) => [r.peran, senBertanda(r.neto)]),
  );
  for (const [peran, jumlah] of Object.entries(HARAPAN.neracaSaldo.peran)) {
    assert.equal(peranDb[peran] ?? "0", jumlah, `AC-05: saldo peran ${peran}`);
  }

  const lr = coreLaporan.hitungLabaRugi(baris);
  assert.equal(lr.totalPendapatanCents, HARAPAN.labaRugi.totalPendapatanCents, "AC-05: pendapatan");
  assert.equal(lr.totalBebanCents, HARAPAN.labaRugi.totalBebanCents, "AC-05: beban");
  assert.equal(lr.labaBersihCents, HARAPAN.labaRugi.labaBersihCents, "AC-05: laba bersih");

  const buku = coreLaporan.hitungBukuBesar(baris, {
    id: (await qa("select id::text from public.akun where peran = 'piutang_usaha'")).id,
    nomor: "110", nama: "Piutang usaha", peran: "piutang_usaha",
  }, "0");
  assert.equal(buku.totalDebitCents, HARAPAN.neracaSaldo.peran.piutang_usaha,
    "AC-05: buku besar piutang debit");
  assert.equal(buku.saldoAkhirCents, HARAPAN.neracaSaldo.peran.piutang_usaha,
    "AC-05: buku besar piutang saldo akhir");

  const nc = coreLaporan.hitungNeraca(baris, baris);
  assert.equal(nc.totalAsetCents, HARAPAN.neraca.totalAsetCents, "AC-06: total aset");
  assert.equal(nc.totalKewajibanCents, HARAPAN.neraca.totalKewajibanCents, "AC-06: kewajiban");
  assert.equal(nc.selisihCents, HARAPAN.neraca.selisihCents, "AC-06: selisih neraca (PPn tak terklasifikasi)");
  const belum = nc.belumDiklasifikasi.find((b) => b.peran === "ppn_keluaran");
  assert.equal(belum?.nilaiCents, HARAPAN.neracaSaldo.peran.ppn_keluaran,
    "AC-06: PPn keluar masuk belumDiklasifikasi");
  const peranPersediaan = ["persediaan_bahan", "barang_dalam_proses", "persediaan_barang_jadi"];
  const dariNeraca = nc.aset
    .filter((b) => peranPersediaan.includes(b.peran))
    .reduce((n, b) => n + BigInt(b.nilaiCents), 0n);
  const saldo = await qa("select coalesce(sum(nilai), 0)::text as nilai from public.saldo_stok");
  assert.equal(dariNeraca.toString(), sen(saldo.nilai), "AC-06: persediaan neraca ≠ saldo_stok");
  assert.equal(dariNeraca.toString(), sen(HARAPAN.neraca.persediaanCents), "AC-06: angka tangan");
  return {
    nr, lr, nc, saldo,
    ringkas: `neraca saldo ${nr.totalDebitCents}/${nr.totalKreditCents} sen, ` +
      `laba ${lr.labaBersihCents} sen, persediaan ${sen(saldo.nilai)}`,
  };
}

async function jalurGagalKredit() {
  await bersihkanSesi();
  const sebelumLedger = await snapshotLedger();
  const sebelumStok = await snapshotStok();
  const tag = `KR-${randomUUID().slice(0, 8)}`;
  const pelanggan = await pelangganUji(`${tag}-PLG`, 0);
  const fg = await produkUji(`${tag}-FG`, "barang_jadi", A.PENJUALAN);
  const dok = await buatDokumenUji("SO", A.PENJUALAN, TOTAL_SO, TGL_SO, `SO gagal ${tag}`);
  const so = (await qa(
    `insert into public.pesanan
       (dokumen_id, nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn,
        total, tarif_ppn, created_by)
     values ($1, $2, $3, $4, 'DRAFT', $5, $5, $6, $7, 0.1100, $8) returning id`,
    [dok.id, dok.nomor, TGL_SO, pelanggan, DPP_SO, PPN_SO, TOTAL_SO, A.PENJUALAN],
  )).id;
  await client.query(
    `insert into public.pesanan_item
       (pesanan_id, produk_id, qty, harga_satuan, nilai_kotor, dpp, ppn, total)
     values ($1, $2, $3, $4, $5, $5, $6, $7)`,
    [so, fg, NILAI.qtyPesan, NILAI.hargaJual, DPP_SO, PPN_SO, TOTAL_SO],
  );
  await transisi("SO kredit VERIFIKASI", dok.id, A.MANAJEMEN, "VERIFIKASI",
    "VERIFIED", async () =>
      rpc("pindah_status_dokumen", T8, [
        dok.id, (await dokumen(dok.id)).versi, "VERIFIED", "VERIFIKASI",
        A.MANAJEMEN, null, false, false,
      ]));
  await transisi("SO kredit CEK_KREDIT", dok.id, A.MANAJEMEN, "CEK_KREDIT",
    "MENUNGGU_PERSETUJUAN_KREDIT", async () => {
      const hasil = await rpc("pindah_status_dokumen", T8, [
        dok.id, (await dokumen(dok.id)).versi, "MENUNGGU_PERSETUJUAN_KREDIT",
        "CEK_KREDIT", A.MANAJEMEN, "Exposure pelanggan melewati batas kredit.",
        false, false,
      ]);
      await client.query(
        "update public.pesanan set status = 'MENUNGGU_PERSETUJUAN_KREDIT' where id = $1", [so],
      );
      return hasil;
    });
  const riwayatAksi = (await riwayat(dok.id)).map((r) => r.aksi);
  assert.deepEqual(riwayatAksi, ["BUAT", "VERIFIKASI", "CEK_KREDIT"]);
  assert.equal((await dokumen(dok.id)).status, "MENUNGGU_PERSETUJUAN_KREDIT");
  assert.equal((await qa("select status from public.pesanan where id = $1", [so])).status,
    "MENUNGGU_PERSETUJUAN_KREDIT");
  const pesan = await harusGagal(
    async () => rpc("pindah_status_dokumen", T8, [
      dok.id, (await dokumen(dok.id)).versi, "SIAP_KIRIM", "CEK_STOK",
      A.GUDANG, null, false, false,
    ]),
    "MENUNGGU_PERSETUJUAN_KREDIT",
    "AC-08(a) lanjut pesanan",
  );
  assert.deepEqual(await snapshotLedger(), sebelumLedger, "AC-10: kredit mengubah jurnal");
  assert.deepEqual(await snapshotStok(), sebelumStok, "AC-10: kredit mengubah stok");
  const alokasi = (await qa(
    "select count(*)::int as jumlah from public.alokasi_stok where pesanan_id = $1", [so],
  )).jumlah;
  assert.equal(alokasi, 0, "AC-08(a): pesanan kredit tidak boleh dialokasikan");
  return pesan;
}

async function jalurGagalPr(supplierId) {
  await bersihkanSesi();
  const sebelumLedger = await snapshotLedger();
  const sebelumStok = await snapshotStok();
  const poSebelum = (await qa("select count(*)::int as jumlah from public.po")).jumlah;
  const tag = `PRD-${randomUUID().slice(0, 8)}`;
  const bahan = await produkUji(`${tag}-BAHAN`, "bahan", A.GUDANG);
  const pr = await rpc("ajukan_pr", ["uuid", "uuid", "date", "jsonb", "text"], [
    A.GUDANG, GUDANG_UTAMA, TGL_PR,
    [{ produk_id: bahan, satuan_id: SATUAN, qty: "5" }], `PR ditolak ${tag}`,
  ]);
  const prId = pr.permintaan_id;
  await transisi("PR gagal PERIKSA", prId, A.PEMBELIAN, "PERIKSA",
    "MENUNGGU_PERSETUJUAN", async () =>
      rpc("periksa_pr", ["uuid", "bigint", "uuid"], [prId, (await dokumen(prId)).versi, A.PEMBELIAN]));
  await transisi("PR gagal TOLAK", prId, A.MANAJEMEN, "TOLAK", "DITOLAK", async () =>
    rpc("tolak_dokumen", ["uuid", "bigint", "uuid", "text"], [
      prId, (await dokumen(prId)).versi, A.MANAJEMEN, `Ditolak uji INT-002 ${tag}`,
    ]));
  const prItem = (await q(
    "select id from public.permintaan_pembelian_item where permintaan_id = $1", [prId],
  ))[0].id;
  const aksi = (await riwayat(prId)).map((r) => r.aksi);
  assert.deepEqual(aksi, ["BUAT", "PERIKSA", "TOLAK"]);
  assert.equal((await dokumen(prId)).status, "DITOLAK");
  const pesan = await harusGagal(
    async () => rpc("terbitkan_po",
      ["uuid", "bigint", "jsonb", "date", "uuid"],
      [prId, (await dokumen(prId)).versi, [{ item_id: prItem, qty: "5" }], TGL_PR, A.PEMBELIAN]),
    "ditolak",
    "AC-08(b) PR ditolak tidak menjadi PO",
  );
  assert.equal((await qa("select count(*)::int as jumlah from public.po where permintaan_id = $1", [prId])).jumlah,
    0, "AC-08(b): PR ditolak tidak boleh punya PO");
  assert.equal((await qa("select count(*)::int as jumlah from public.po")).jumlah, poSebelum,
    "AC-08(b): jumlah PO berubah");
  assert.deepEqual(await snapshotLedger(), sebelumLedger, "AC-10: PR ditolak mengubah jurnal");
  assert.deepEqual(await snapshotStok(), sebelumStok, "AC-10: PR ditolak mengubah stok");
  await harusGagal(
    async () => rpc("pindah_status_dokumen", T8, [
      prId, (await dokumen(prId)).versi, "REVISI", "REVISI",
      A.MANAJEMEN, "coba", false, false,
    ]),
    "DITOLAK",
    "AC-08(b): DITOLAK terminal",
  );
  assert.ok(supplierId, "supplier tidak dipakai pada jalur PR ditolak");
  return pesan;
}

async function jalurGagalQc(supplierId) {
  await bersihkanSesi();
  const sebelumLedger = await snapshotLedger();
  const sebelumStok = await snapshotStok();
  const tag = `QCG-${randomUUID().slice(0, 8)}`;
  const bahan = await produkUji(`${tag}-BAHAN`, "bahan", A.GUDANG);
  const siap = await pengadaanHinggaPenerimaan({
    tag, produkId: bahan, supplierId, qty: 5, harga: NILAI.hargaBahan,
    tanggal: TGL_PR,
  });
  const qc = await transisi(`Penerimaan ${tag} QC_GAGAL`, siap.penerimaanDok,
    A.QC, "QC", "QC_GAGAL", async () =>
      rpc("catat_qc_penerimaan",
        ["uuid", "bigint", "jsonb", "timestamptz", "uuid"],
        [siap.penerimaanId, (await dokumen(siap.penerimaanDok)).versi,
          [{ penerimaan_item_id: siap.itemId, qty_lulus: "0" }],
          `${TGL_TERIMA_BAHAN} 08:00:00+00`, A.QC]));
  assert.equal(qc.status, "QC_GAGAL");
  assert.equal(qc.jurnal_id, null, "QC gagal tidak boleh memposting jurnal");
  assert.equal(uang(qc.total_nilai), 0);
  const aksi = (await riwayat(siap.penerimaanDok)).map((r) => r.aksi);
  assert.deepEqual(aksi, ["BUAT", "QC"]);
  const mutasi = (await qa(
    `select count(*)::int as jumlah from public.mutasi_stok
     where sumber_tipe = 'PENERIMAAN_BARANG' and sumber_id = $1`, [siap.penerimaanId],
  )).jumlah;
  assert.equal(mutasi, 0, "AC-08(c): QC gagal tidak boleh memasukkan stok");
  assert.deepEqual(await snapshotLedger(), sebelumLedger, "AC-10: QC gagal mengubah jurnal");
  assert.deepEqual(await snapshotStok(), sebelumStok, "AC-10: QC gagal mengubah stok");
  return "QC_GAGAL tanpa mutasi_stok/jurnal baru";
}

async function cekTulisanLangsung() {
  // Pola dipecah supaya pemeriksaan tidak mencocokkan sumbernya sendiri.
  const kata = ["insert\\s+into", "update", "delete\\s+from"].join("|");
  const tabel = ["jurnal", "detail_jurnal", "mutasi_stok", "saldo_stok"].join("|");
  const pola = new RegExp(
    `(?:${kata})\\s+(?:public\\.)?(?:${tabel})\\b`,
    "i",
  );
  const isi = readFileSync(new URL("./verify-int-002.mjs", import.meta.url), "utf8")
    .replace(/^\s*\/\/.*$/gm, "");
  const temuan = isi.split("\n").filter((baris) => pola.test(baris));
  assert.deepEqual(temuan, [], `AC-01: tulisan langsung ke tabel Posting ditemukan: ${temuan.join(" | ")}`);
  return "0 tulisan langsung ke jurnal/detail_jurnal/mutasi_stok/saldo_stok";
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

  awal = await snapshot();

  await catat("AC-09", "Seed kosong ditolak dengan pesan pnpm db:seed", async () => {
    const detail = await cekSeed();
    await client.query("savepoint int002_tanpa_seed");
    let pesan = "";
    try {
      await client.query("delete from public._seed_meta");
      await cekSeed();
    } catch (error) {
      pesan = error instanceof Error ? error.message : String(error);
    }
    await client.query("rollback to savepoint int002_tanpa_seed");
    await client.query("release savepoint int002_tanpa_seed");
    assert.ok(pesan.includes("pnpm db:seed"), `AC-09: pesan "${pesan}"`);
    await cekSeed();
    return `${detail}; negatif: ${pesan}`;
  });

  await catat("AC-01", "Rantai berjalan berurutan tanpa SQL manual di luar langkah", async () => {
    await client.query("savepoint int002_run_pertama");
    const pertama = await jalankanRantai("A");
    assert.ok(pertama.so && pertama.pengadaan && pertama.payroll, "rantai pertama tidak lengkap");
    const akhirPertama = await snapshot();
    await client.query("rollback to savepoint int002_run_pertama");
    await client.query("release savepoint int002_run_pertama");
    const chain = await jalankanRantai("B");
    const sesudah = await snapshot();
    const pertamaDelta = selisihSnapshot(awal, akhirPertama);
    const keduaDelta = selisihSnapshot(awal, sesudah);

    assert.deepEqual(periodeDiverifikasi, ["2041-05", "2041-06"],
      `AC-01: periode payroll dua putaran: ${JSON.stringify(periodeDiverifikasi)}`);
    await catat("AC-07", "Dua run dari seed menghasilkan snapshot identik", async () => {
      assert.deepEqual(keduaDelta, pertamaDelta,
        `AC-07: ${JSON.stringify(pertamaDelta)} != ${JSON.stringify(keduaDelta)}`);
      return `${JSON.stringify(keduaDelta)}`;
    });

    await catat("AC-02", "Status akhir dokumen sesuai tabel nilai yang diharapkan", async () => {
      await cekStatusDanRiwayat();
      return Object.entries(HARAPAN.status).map(([k, v]) => `${k}=${v}`).join(", ");
    });

    await catat("AC-03", "Setiap transisi menambah satu riwayat beraktor dan berwaktu", async () => {
      const total = Object.values(HARAPAN.riwayat)
        .reduce((n, aksi) => n + aksi.length, 0);
      for (const kunciDokumen of Object.keys(HARAPAN.riwayat)) {
        assert.ok(dokumenRantai[kunciDokumen], `dokumen ${kunciDokumen} tidak tercatat`);
      }
      assert.equal(total, 34, "AC-03: jumlah transisi yang diharapkan berubah");
      return `${total} riwayat terverifikasi pada 8 dokumen`;
    });

    await catat("AC-04", "Setiap jurnal baru pada setiap langkah balance", async () => {
      assert.ok(jurnalDiperiksa.length > 0, "AC-04: tidak ada jurnal yang diperiksa");
      let tidakBalance = 0;
      for (const id of jurnalDiperiksa) {
        const j = await qa(
          `select (select coalesce(sum(debit), 0) from public.detail_jurnal where jurnal_id = $1) as debit,
                  (select coalesce(sum(kredit), 0) from public.detail_jurnal where jurnal_id = $1) as kredit`,
          [id],
        );
        if (uang(j.debit) !== uang(j.kredit)) tidakBalance += 1;
      }
      assert.equal(tidakBalance, 0, "AC-04: jurnal tidak balance");
      return `${langkahRantai.length} langkah, ${jurnalDiperiksa.length} jurnal balance`;
    });

    await catat("AC-05", "Angka laporan C-009 sesuai nilai yang dihitung tangan", async () => {
      const hasil = await cekLaporan();
      return hasil.ringkas;
    });

    await catat("AC-06", "Persediaan di neraca sama dengan total saldo_stok", async () => {
      const hasil = await cekLaporan();
      return `neraca ${HARAPAN.neraca.persediaanCents} sen = saldo_stok ${hasil.saldo.nilai}`;
    });

    await catat("AC-08", "Tiga jalur gagal: kredit, PR ditolak, QC gagal", async () => {
      await client.query("savepoint int002_gagal_kredit");
      const pesanKredit = await jalurGagalKredit();
      await client.query("rollback to savepoint int002_gagal_kredit");
      await client.query("release savepoint int002_gagal_kredit");

      await client.query("savepoint int002_gagal_pr");
      const pesanPr = await jalurGagalPr(chain.supplier);
      await client.query("rollback to savepoint int002_gagal_pr");
      await client.query("release savepoint int002_gagal_pr");

      await client.query("savepoint int002_gagal_qc");
      const pesanQc = await jalurGagalQc(chain.supplier);
      await client.query("rollback to savepoint int002_gagal_qc");
      await client.query("release savepoint int002_gagal_qc");

      return `${pesanKredit} | ${pesanPr} | ${pesanQc}`;
    });

    await catat("AC-10", "Jalur gagal tidak mengubah mutasi, saldo, atau jurnal", async () => {
      // Diperiksa langsung oleh masing-masing jalur gagal lewat snapshot.
      const sesudah = await snapshotLedger();
      const stok = await snapshotStok();
      assert.equal(uang(sesudah.debit), uang(sesudah.kredit), "AC-10: ledger tidak balance");
      assert.ok(Number(stok.saldo) > 0, "AC-10: saldo stok hilang");
      return `ledger ${sesudah.jurnal}/${sesudah.detail} balance; stok ${stok.saldo} baris`;
    });

    const akhir = await snapshotLedger();
    assert.equal(uang(akhir.debit), uang(akhir.kredit), "Total debit/kredit akhir tidak sama");
    console.log(
      `\nRINGKASAN_INT002 ${JSON.stringify({
       AC: 10,
       debit: uang(akhir.debit),
       detail: akhir.detail,
       jurnal: akhir.jurnal,
       kredit: uang(akhir.kredit),
       langkah: langkahRantai.map((l) => l.label),
       snapshot: keduaDelta,
     })}`,
    );
    console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
  });

  await catat("AC-01/INV-01", "Tidak ada tulisan langsung ke tabel posting", async () =>
    cekTulisanLangsung());
} catch (error) {
  console.error(`\n[INT-002] GAGAL: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (transaksiAktif) {
    try {
      await client.query("rollback");
    } catch (error) {
      console.error(
        `\n[INT-002] GAGAL: rollback gagal: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exitCode = 1;
    }
  }
  await client.end().catch(() => {});
}

// Koneksi terpisah membuktikan rollback menghapus semua tulisan uji.
if (awal) {
  const cek = new Client({ connectionString: DB_URL });
  try {
    await cek.connect();
    const { rows } = await cek.query(SNAPSHOT_SQL);
    const sisa = rows[0];
    const berbeda = [];
    for (const kunci of [...KUNCI_SNAPSHOT, "debit", "kredit", "nilai_stok"]) {
      const kiri = kunci === "debit" || kunci === "kredit" || kunci === "nilai_stok"
        ? uang(awal[kunci]) : awal[kunci];
      const kanan = kunci === "debit" || kunci === "kredit" || kunci === "nilai_stok"
        ? uang(sisa[kunci]) : sisa[kunci];
      if (kiri !== kanan) berbeda.push(`${kunci}: ${kiri} != ${kanan}`);
    }
    console.log(`RESIDU_INT002 ${JSON.stringify(sisa)}`);
    if (berbeda.length > 0) {
      console.error(`\n[INT-002] GAGAL: residu setelah rollback — ${berbeda.join(", ")}\n`);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(
      `\n[INT-002] GAGAL: cek residu gagal: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  } finally {
    await cek.end().catch(() => {});
  }
}
