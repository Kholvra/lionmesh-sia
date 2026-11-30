#!/usr/bin/env node
// Fictional local demo data. Workflow operations are adapted from the verified
// INT-002 scenario; baseline account and master seed remains separate.
// Run with --dry-run to validate and roll back all changes.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi DEMO hanya boleh berjalan pada database lokal.",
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

const TGL_AWAL = "2025-05-01 09:00:00 Asia/Jakarta";
const TGL_SO = "2025-05-02";
const TGL_PR = "2025-05-18";
const TGL_TERIMA_BAHAN = "2025-05-20";
const TGL_PRODUKSI = "2025-05-21 09:00:00 Asia/Jakarta";
const TGL_TERIMA_FG = "2025-05-22 09:00:00 Asia/Jakarta";
const TGL_KIRIM = "2025-05-25";
const TGL_FAKTUR = "2025-05-26";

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
const NILAI_HPP = NILAI.qtyKirim * 10000;

const T8 = ["uuid", "bigint", "text", "text", "uuid", "text", "boolean", "boolean"];
const T10 = [
  "uuid", "uuid", "timestamptz", "text", "numeric", "numeric",
  "text", "uuid", "text", "uuid",
];

const client = new Client({ connectionString: DB_URL });

const langkahRantai = [];
const jurnalDiperiksa = [];
const dokumenRantai = {};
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

/** RPC core (post_journal, k10, tutup_periode): tanpa klaim authenticated. */
/** `set local` bertahan sampai transaksi luar selesai — kosongkan tiap awal phase. */
async function bersihkanSesi() {
  await client.query("reset role");
  await client.query("select set_config('request.jwt.claims', '', true)");
  await client.query("select set_config('request.jwt.claim.sub', '', true)");
  await client.query("select set_config('request.jwt.claim.role', '', true)");
}

function kunci(tag, nama) {
  return `DEMO2025-${tag}-${nama}-${randomUUID()}`;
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
      "Periksa seed dasar lokal sebelum melanjutkan.",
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
      "Master rantai belum lengkap. Periksa seed dasar lokal sebelum melanjutkan.",
    );
  }
  return `seed ${meta.versi}, ${master.aktor} aktor, ${master.akun} akun, ${master.pajak} tarif pajak`;
}

const DEMO_NAMES = {
  A: { pelanggan: "PT Pilar Konstruksi Demo", pemasok: "PT Baja Cakra Demo", ukuran: "M6" },
  B: { pelanggan: "PT Mitra Beton Demo", pemasok: "PT Kawat Sentosa Demo", ukuran: "M8" },
  C: { pelanggan: "PT Cipta Gedung Demo", pemasok: "PT Metal Prima Demo", ukuran: "M10" },
  D: { pelanggan: "PT Karya Infrastruktur Demo", pemasok: "PT Sumber Baja Demo", ukuran: "M6" },
  E: { pelanggan: "PT Nusantara Beton Demo", pemasok: "PT Kawat Mandiri Demo", ukuran: "M8" },
  F: { pelanggan: "PT Pembangunan Raya Demo", pemasok: "PT Baja Sejahtera Demo", ukuran: "M10" },
};

async function produkUji(kode, tipe, actor) {
  return (await qa(
    `insert into public.produk (kode, nama, tipe, satuan_dasar_id, aktif, created_by, updated_by)
     values ($1, $2, $3, $4, true, $5, $5) returning id`,
    [kode, `${tipe === "bahan" ? "Kawat baja" : "Wiremesh"} ${DEMO_NAMES[kode.split("-")[1]]?.ukuran ?? "Demo"} · Demo`, tipe, SATUAN, actor],
  )).id;
}

async function pelangganUji(kode, batas) {
  return (await qa(
    `insert into public.pelanggan (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, $3, 'aktif') returning id`,
    [kode, DEMO_NAMES[kode.split("-")[1]]?.pelanggan ?? `Pelanggan ${kode}`, batas],
  )).id;
}

async function pemasokUji(kode) {
  return (await qa(
    `insert into public.pemasok (nama, termin_hari, created_by, updated_by)
     values ($1, 30, $2, $2) returning id`,
    [DEMO_NAMES[kode.split("-")[0]]?.pemasok ?? `Pemasok ${kode}`, A.PEMBELIAN],
  )).id;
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
        `Permintaan uji DEMO ${tag}`,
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
  const fg = await produkUji(`DEMO2025-${tag}-FG`, "barang_jadi", A.PRODUKSI);
  const bahan = await produkUji(`DEMO2025-${tag}-BAHAN`, "bahan", A.PRODUKSI);
  const pelanggan = await pelangganUji(`DEMO2025-${tag}-PLG`, NILAI.batasKredit);
  const supplier = await pemasokUji(`${tag}-SUP`);

  const awal = await langkah("stok awal kawat jadi", async () => {
    const mutasi = await rpc("catat_mutasi_stok", T10, [
      fg, GUDANG_UTAMA, TGL_AWAL, "MASUK", NILAI.qtyAwal, 10000,
      "MANUAL", randomUUID(), `Stok awal kawat uji ${tag}`, A.GUDANG,
    ]);
    assert.equal(uang(mutasi.nilai), NILAI_AWAL, "stok awal 200 × 10.000");
    const j = await postJurnal({
      tanggal: TGL_AWAL, tipe: "PENERIMAAN_BARANG", id: randomUUID(),
      nomor: `DEMO2025-${tag}-SALDO-AWAL`, pemicu: "SALDO_AWAL_DEMO2025",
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
      [A.PRODUKSI, fg, "2025-05-01", 2, 2,
        [{ komponen_produk_id: bahan, satuan_id: SATUAN, qty_per_unit: 1, urutan: 1 }],
        kunci(tag, "bom")]);
    const riwayatSebelum = await jumlahRiwayatGlobal();
    const wo = await rpc("k10_buat_spk",
      ["uuid", "uuid", "uuid", "uuid", "date", "date", "numeric", "text"],
      [A.PRODUKSI, fg, v.versi_id, GUDANG_UTAMA, "2025-05-20", "2025-05-30",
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
      [A.PRODUKSI, woId, KARYAWAN_LEMBUR, "2025-05-21", NILAI.jamKjk,
        NILAI.tarifKjk, kunci(tag, "kjk"), `Lembur kawat ${tag}`]);
    if (tag === "A") await rpc("k10_tetapkan_tarif_overhead",
      ["uuid", "date", "numeric", "numeric", "text", "text"],
      [A.ACCOUNTING, "2025-01-01", NILAI.tarifOverhead, 1000,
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
    await client.query("update public.pengiriman set status = 'DIKIRIM', jurnal_hpp_id = $2 where id = $1", [sj, j.jurnal_id]);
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


  return {
    awal, bom, fg, bahan, customer: pelanggan, supplier, hpp, keluar,
    pengadaan, sj, so, terimaFg, qcProduksi,
  };
}


async function sebagaiAktor(actorId, jalankan) {
  const sesi = randomUUID();
  await client.query("insert into auth.sessions (id, user_id, created_at, updated_at) values ($1, $2, now(), now())", [sesi, actorId]);
  await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: actorId, session_id: sesi, role: "authenticated" })]);
  await client.query("select set_config('request.jwt.claim.sub', $1, true)", [actorId]);
  await client.query("select set_config('request.jwt.claim.role', 'authenticated', true)");
  await client.query("set local role authenticated");
  try {
    return await jalankan();
  } finally {
    await client.query("reset role");
    await client.query("select set_config('request.jwt.claims', '', true)");
    await client.query("select set_config('request.jwt.claim.sub', '', true)");
    await client.query("select set_config('request.jwt.claim.role', '', true)");
    await client.query("delete from auth.sessions where id = $1", [sesi]);
  }
}

async function validasiSemuaDepartemen(periodeId, supervisor) {
  const departemen = await q("select public.gj_departemen_periode($1::uuid) as id", [periodeId]);
  if (!departemen.length) throw new Error("Periode demo tidak memiliki departemen untuk divalidasi.");
  await sebagaiAktor(supervisor, async () => {
    for (const dep of departemen) await rpc("validasi_departemen", ["uuid", "uuid"], [periodeId, dep.id]);
  });
  const validasi = await qa("select count(*)::int as jumlah from public.validasi_departemen_periode v join public.periode_gaji p on p.id=v.periode_gaji_id and p.putaran_rekap=v.putaran_rekap where p.id=$1", [periodeId]);
  if (validasi.jumlah !== departemen.length) throw new Error("Validasi departemen demo tidak lengkap.");
  return validasi.jumlah;
}

async function seedPenggajian() {
  const hr = A.HR;
  const supervisor = "f0080000-0000-4000-8100-000000000012";
  const pemeriksaan = await qa("select count(*)::int as jumlah from public.profiles where id = $1::uuid and peran = $2 and aktif", [supervisor, "Supervisor Lapangan"]);
  if (pemeriksaan.jumlah !== 1) throw new Error("Akun Supervisor Lapangan lokal tidak tersedia.");
  const periode = await buatDokumenUji("PERIODE_GAJI", hr, null, "2025-05-01", "Periode demo Mei 2025");
  const periodeGaji = await qa(
    `insert into public.periode_gaji (dokumen_id, kode, nama, tanggal_mulai, tanggal_selesai, created_by, updated_by)
     values ($1, '2025-05', 'Mei 2025 · Demo', '2025-05-01', '2025-05-31', $2, $2) returning id`,
    [periode.id, hr],
  );
  const karyawan = await q("select id from public.karyawan where id::text like 'f0160000-0000-4000-8300-%' and status = 'AKTIF' order by id");
  if (karyawan.length !== 4) throw new Error("Empat karyawan contoh aktif diperlukan untuk demo penggajian.");
  const tanggal = await q("select d::date::text as tanggal from generate_series(date '2025-05-01', date '2025-05-31', interval '1 day') d where extract(isodow from d) < 6 order by d");
  for (const orang of karyawan) {
    for (const hari of tanggal) {
      const dokumen = await buatDokumenUji("PRESENSI", hr, null, hari.tanggal, `Presensi demo ${hari.tanggal}`);
      await client.query("insert into public.presensi (dokumen_id, karyawan_id, tanggal, kehadiran, jam_masuk, jam_pulang, sumber, created_by, updated_by) values ($1, $2, $3, 'HADIR', '08:00', '17:00', 'IMPOR', $4, $4)", [dokumen.id, orang.id, hari.tanggal, hr]);
    }
  }
  await sebagaiAktor(hr, () => rpc("rekap_periode", ["uuid"], [periodeGaji.id]));
  const validasiDepartemen = await validasiSemuaDepartemen(periodeGaji.id, supervisor);
  return { periodeId: periodeGaji.id, karyawan: karyawan.length, presensi: karyawan.length * tanggal.length, validasiDepartemen };
}

const DEMO_TAGS = ["A", "B", "C"];
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--dry-run" && arg !== "--uji-gagal")) {
  console.error("[seed:demo] Argumen tidak dikenal. Gunakan --dry-run untuk simulasi.");
  process.exit(1);
}
const dryRun = args.includes("--dry-run");
const ujiGagal = args.includes("--uji-gagal");
if (ujiGagal && !dryRun) {
  console.error("[seed:demo] --uji-gagal hanya dapat digunakan bersama --dry-run.");
  process.exit(1);
}
let committed = false;
let committing = false;
try {
  await client.connect();
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(hashtext($1))", ["lionmesh-demo-seed-2025-v1"]);
  await cekSeed();
  const existing = await qa("select count(*)::int as jumlah from public.produk where kode = any($1::text[])", [DEMO_TAGS.map((tag) => `DEMO2025-${tag}-FG`)]);
  if (existing.jumlah > 0) throw new Error("Data demo sudah ada atau kode produk berbenturan. Tidak ada data yang diubah.");
  const konflik = await qa("select (select count(*)::int from public.periode_gaji where tanggal_mulai <= '2025-05-31' and tanggal_selesai >= '2025-05-01') as periode, (select count(*)::int from public.tarif_overhead where berlaku_dari = '2025-01-01') as tarif");
  if (konflik.periode || konflik.tarif) throw new Error("Periode Mei 2025 atau tarif overhead 1 Januari 2025 sudah ada. Data demo tidak dijalankan.");
  const awal = await snapshot();
  for (const tag of DEMO_TAGS) {
    await jalankanRantai(tag);
    if (ujiGagal) throw new Error("Kegagalan simulasi untuk memeriksa rollback.");
  }
  const penggajian = await seedPenggajian();
  const akhir = await snapshot();
  const delta = selisihSnapshot(awal, akhir);
  if (delta.debit !== delta.kredit) throw new Error("Jurnal demo tidak seimbang.");
  if (delta.dokumen !== 22 + penggajian.presensi || delta.jurnal !== 24 || delta.mutasi !== 15 || delta.periode_gaji !== 1) throw new Error(`Jumlah hasil demo tidak sesuai: ${JSON.stringify(delta)}`);
  const stokTidakCocok = await qa(`
    select count(*)::int as jumlah from (
      select s.produk_id, s.gudang_id
      from public.saldo_stok s
      join public.produk p on p.id = s.produk_id
      join public.mutasi_stok m on m.produk_id = s.produk_id and m.gudang_id = s.gudang_id
      where p.kode like 'DEMO2025-%'
      group by s.produk_id, s.gudang_id, s.qty, s.nilai
      having s.qty <> sum(m.qty)
          or s.nilai <> sum(case when m.qty > 0 then m.nilai else -m.nilai end)
    ) tidak_cocok`);
  if (stokTidakCocok.jumlah) throw new Error("Saldo stok demo tidak cocok dengan mutasi.");
  committing = !dryRun;
  await client.query(dryRun ? "rollback" : "commit");
  committing = false;
  committed = !dryRun;
  console.log(`[seed:demo] ${dryRun ? "Simulasi selesai; semua perubahan dibatalkan" : "Data demo tersimpan"}: ${JSON.stringify({ ...delta, penggajian })}`);
} catch (error) {
  if (!committed) await client.query("rollback").catch(() => {});
  console.error(`[seed:demo] ${committing ? "Hasil commit tidak pasti; periksa data demo sebelum mencoba lagi" : "Gagal; perubahan dibatalkan"}: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
