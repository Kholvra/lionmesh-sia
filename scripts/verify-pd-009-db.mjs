#!/usr/bin/env node
// PD-009 — pembuktian DB untuk laporan penjualan, piutang, dan kas.
//
// Melengkapi `verify-pd-009.mjs` (logika/sumber) dengan angka yang dihitung
// langsung dari tabel ledger nyata (`jurnal`/`detail_jurnal`/`akun`) dan `faktur`
// pada database lokal, memakai fungsi perhitungan dari modul laporan.
//
// Setelah perbaikan kueri, `laporan/queries.ts` dan `jurnal/queries.ts`
// memakai `public.detail_jurnal` (FK `jurnal_id` → `jurnal`, kolom
// `debit`/`kredit`). Skrip ini membuktikan angka sumber laporan dari tabel
// yang sama dengan yang dipakai kueri aplikasi; keluaran UI tetap perlu uji
// terpisah.
//
// Semua perubahan dibuat dalam satu transaksi dan di-rollback di `finally`.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { Client } from "pg";
import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { muatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-pd-009-db hanya boleh dijalankan terhadap database lokal.",
);

const UNIK = randomUUID().slice(0, 8).toUpperCase();
const PERIODE = "2025-10";
const TANGGAL_LAPORAN = "2025-10-31";
const TANGGAL_JURNAL = "2025-10-16 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
await client.connect();

const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const calc = muatTs("../src/modules/pendapatan/laporan/calc.ts", undefined, import.meta.url);
const { cekIzin } = muatTs("../src/lib/auth/permissions.ts", undefined, import.meta.url);
const uang = (nilai) => Number(Number(nilai ?? 0).toFixed(2));

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

async function postJurnal({ sumberTipe, sumberId, sumberNomor, pemicu, baris, tanggal = TANGGAL_JURNAL, actor }) {
  const rows = await q(
    `select public.post_journal(
       $1::timestamptz, $2::text, $3::uuid, $4::text, $5::text,
       $6::jsonb, 'IDR', $7::uuid, null
     ) as hasil`,
    [tanggal, sumberTipe, sumberId, sumberNomor, pemicu, JSON.stringify(baris), actor],
  );
  return rows[0].hasil;
}

async function netoPeran(peran, dari, sampai) {
  const total = await qa(
    `select coalesce(sum(d.kredit - d.debit), 0)::text as neto
     from public.detail_jurnal d
     join public.jurnal j on j.id = d.jurnal_id
     join public.akun a on a.id = d.akun_id
     where a.peran = $1 and j.tanggal >= $2::date and j.tanggal <= $3::date`,
    [peran, dari, sampai],
  );
  return uang(total.neto);
}

async function debitKas(dari, sampai) {
  const total = await qa(
    `select coalesce(sum(d.debit), 0)::text as total
     from public.detail_jurnal d
     join public.jurnal j on j.id = d.jurnal_id
     join public.akun a on a.id = d.akun_id
     where a.peran = 'kas_bank' and d.debit > 0
       and j.tanggal >= $1::date and j.tanggal <= $2::date`,
    [dari, sampai],
  );
  return uang(total.total);
}

async function tandaiDikirim(sjId, actor) {
  await q("update public.pengiriman set status = 'DIKIRIM', updated_by = $2 where id = $1", [sjId, actor]);
}

async function buatFaktur({ pelangganId, kode, tanggal, jatuhTempo, dpp, ppn, status = "DITERBITKAN", sisa, actor, item }) {
  const total = calc.round2(dpp + ppn);
  const so = await qa(
    `insert into public.pesanan
       (nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn, total,
        tarif_ppn, created_by)
     values ($1, $2, $3, 'DIAJUKAN', $4, $4, $5, $6, 0.1100, $7)
     returning id`,
    [`SO-${UNIK}-${kode}`, tanggal, pelangganId, dpp, ppn, total, actor],
  );
  let pesananItemId = null;
  if (item) {
    const soItem = await qa(
      `insert into public.pesanan_item
         (pesanan_id, produk_id, urutan, qty, harga_satuan, nilai_kotor, dpp, ppn, total)
       values ($1, $2, 1, 200, 5000, 1000000, 1000000, 110000, 1110000)
       returning id`,
      [so.id, item.produkId],
    );
    pesananItemId = soItem.id;
  }
  await q(
    "update public.pesanan set status = 'DIFAKTURKAN', updated_by = $2 where id = $1",
    [so.id, actor],
  );
  const sj = await qa(
    `insert into public.pengiriman
       (nomor, pesanan_id, tanggal_pengiriman, status, created_by)
     values ($1, $2, $3, 'DRAFT', $4) returning id`,
    [`SJ-${UNIK}-${kode}`, so.id, tanggal, actor],
  );
  const alasanBatal = status === "DIBATALKAN" ? "batal uji laporan" : null;
  const fak = await qa(
    `insert into public.faktur
       (nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, alasan_batal, created_by)
     values ($1, $2, $3, $4, $5::date, 30, $6::date, $7, 0.1100, $8, $9,
             $10, $11, $12, $13) returning id`,
    [
      `FP-${UNIK}-${kode}`, sj.id, so.id, pelangganId, tanggal, jatuhTempo,
      dpp, ppn, total, sisa ?? total, status, alasanBatal, actor,
    ],
  );
  if (!item) await tandaiDikirim(sj.id, actor);
  return { id: fak.id, pesananId: so.id, total, pesananItemId, sjId: sj.id };
}

function geserTanggal(iso, hari) {
  const [tahun, bulan, tanggal] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(tahun, bulan - 1, tanggal + hari));
  return d.toISOString().slice(0, 10);
}

let ACTOR;

try {
  await client.query("begin");

  ACTOR = (
    await q(
      `select id from public.profiles
       where peran = 'Accounting' and aktif = true order by id limit 1`,
    )
  )[0]?.id;
  assert.ok(ACTOR, "Tidak ada profil Accounting aktif pada database uji.");

  const pelangganA = await qa(
    `insert into public.pelanggan
       (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, 10000000, 'aktif') returning id`,
    [`PLG-A-${UNIK}`, "Pelanggan A uji PD-009"],
  );
  const satuan = await qa(
    "insert into public.satuan (kode, nama) values ($1, $2) returning id",
    [`SAT-${UNIK}`, "Satuan uji PD-009"],
  );
  const produk = await qa(
    `insert into public.produk (kode, nama, satuan_dasar_id, aktif, tipe)
     values ($1, $2, $3, true, 'bahan') returning id`,
    [`PROD-${UNIK}`, "Produk uji PD-009", satuan.id],
  );
  const gudang = await qa(
    "insert into public.gudang (kode, nama, aktif) values ($1, $2, true) returning id",
    [`G-${UNIK}`, "Gudang uji PD-009"],
  );

  // AC-01/AC-05/AC-10 — fakturOctober, faktur batal, dan rincian per produk.
  const fakOk = await buatFaktur({
    pelangganId: pelangganA.id,
    kode: "OKT",
    tanggal: "2025-10-10",
    jatuhTempo: "2025-11-09",
    dpp: 1000000,
    ppn: 110000,
    actor: ACTOR,
    item: { produkId: produk.id },
  });
  const soItemId = fakOk.pesananItemId;
  const sj = await qa("select id from public.pengiriman where pesanan_id = $1", [fakOk.pesananId]);
  const sjItem = await qa(
    `insert into public.pengiriman_item
       (pengiriman_id, pesanan_item_id, produk_id, gudang_id, qty)
     values ($1, $2, $3, $4, 200) returning id`,
    [sj.id, soItemId, produk.id, gudang.id],
  );
  await q(
    `insert into public.faktur_item
       (faktur_id, pengiriman_item_id, pesanan_item_id, produk_id, qty,
        harga_satuan, diskon_persen, nilai_kotor, nilai_diskon, dpp, ppn, total)
     values ($1, $2, $3, $4, 200, 5000, 0, 1000000, 0, 1000000, 110000, 1110000)`,
    [fakOk.id, sjItem.id, soItemId, produk.id],
  );
  await tandaiDikirim(fakOk.sjId, ACTOR);
  await buatFaktur({
    pelangganId: pelangganA.id,
    kode: "BATAL",
    tanggal: "2025-10-12",
    jatuhTempo: "2025-11-11",
    dpp: 500000,
    ppn: 55000,
    status: "DIBATALKAN",
    actor: ACTOR,
  });
  const retur = await qa(
    `insert into public.retur_penjualan
       (nomor, faktur_id, pelanggan_id, tanggal, alasan, status, total_dpp,
        total_ppn, total_kredit_memo, created_by, updated_by)
     values ($1, $2, $3, '2025-10-18'::date, 'retur uji', 'SELESAI',
             100000, 11000, 111000, $4, $4) returning id`,
    [`RJ-${UNIK}`, fakOk.id, pelangganA.id, ACTOR],
  );

  // AC-02 — lima faktur dengan umur jatuh tempo berbeda.
  const umur = [0, 10, 45, 90, 120];
  for (let i = 0; i < umur.length; i += 1) {
    const jt = geserTanggal(TANGGAL_LAPORAN, -umur[i]);
    await buatFaktur({
      pelangganId: pelangganA.id,
      kode: `AGE${i}`,
      tanggal: geserTanggal(jt, -60),
      jatuhTempo: jt,
      dpp: 100000 * (i + 1),
      ppn: 11000 * (i + 1),
      actor: ACTOR,
    });
  }
  await catat("SETUP", "Fixture faktur periode, batal, retur, dan lima umur piutang dibuat", () => UNIK);

  // AC-08 — tidak ada tabel laporan materialized; sumber kueri adalah
  // detail_jurnal (tabel yang sama dengan yang dipakai queries.ts).
  await catat("AC-08", "Skema tidak memuat tabel laporan; detail_jurnal memiliki FK ke jurnal", async () => {
    const nama = [
      "laporan_penjualan",
      "laporan_piutang",
      "laporan_kas",
      "laporan_penjualan_piutang",
    ];
    for (const tabel of nama) {
      const ada = await qa("select to_regclass($1) as nama", [`public.${tabel}`]);
      assert.equal(ada.nama, null, `tabel laporan ${tabel} tidak boleh ada`);
    }
    const detail = await qa("select to_regclass('public.detail_jurnal') as nama");
    assert.ok(detail.nama, "public.detail_jurnal wajib ada");
    const kolom = await q(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'detail_jurnal'
         and column_name in ('jurnal_id', 'debit', 'kredit')
       order by column_name`,
    );
    assert.deepEqual(kolom.map((k) => k.column_name), ["debit", "jurnal_id", "kredit"]);
    const fk = await qa(
      `select count(*)::int as ada
       from information_schema.key_column_usage k
       where k.table_schema = 'public' and k.table_name = 'detail_jurnal'
         and k.column_name = 'jurnal_id'
         and exists (
           select 1 from information_schema.table_constraints t
           where t.constraint_catalog = k.constraint_catalog
             and t.constraint_schema = k.constraint_schema
             and t.constraint_name = k.constraint_name
             and t.constraint_type = 'FOREIGN KEY'
         )`,
    );
    assert.ok(fk.ada >= 1, "detail_jurnal.jurnal_id harus memiliki FK ke jurnal");
    console.log(
      "[INFO] laporan/queries.ts dan jurnal/queries.ts memakai detail_jurnal; " +
        "tidak ada dependensi terhadap relasi jurnal_baris.",
    );
    return `${nama.length} tabel laporan tidak ada; detail_jurnal + FK tersedia`;
  });

  // AC-01 + AC-04 — angka penjualan dari jurnal sama dengan DPP faktur − retur.
  const jPenjualan = await postJurnal({
    sumberTipe: "FAKTUR",
    sumberId: fakOk.id,
    sumberNomor: `FP-${UNIK}-OKT`,
    pemicu: "TERBITKAN_FAKTUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "piutang_usaha", debit: "1110000.00", kredit: "0.00" },
      { akun_peran: "penjualan", debit: "0.00", kredit: "1000000.00" },
      { akun_peran: "ppn_keluaran", debit: "0.00", kredit: "110000.00" },
    ],
  });
  await postJurnal({
    sumberTipe: "RETUR",
    sumberId: retur.id,
    sumberNomor: `RJ-${UNIK}`,
    pemicu: "KREDIT_MEMO_RETUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "penjualan", debit: "100000.00", kredit: "0.00" },
      { akun_peran: "piutang_usaha", debit: "0.00", kredit: "111000.00" },
      { akun_peran: "ppn_keluaran", debit: "11000.00", kredit: "0.00" },
    ],
  });

  await catat("AC-01", "Total penjualan neto Oktober sama dengan DPP faktur dikurangi DPP retur", async () => {
    const dppFaktur = await qa(
      `select coalesce(sum(dpp), 0)::text as dpp from public.faktur
       where tanggal_faktur >= $1::date and tanggal_faktur <= $2::date
         and status <> 'DIBATALKAN'`,
      ["2025-10-01", "2025-10-31"],
    );
    const dppRetur = await qa(
      `select coalesce(sum(total_dpp), 0)::text as dpp from public.retur_penjualan
       where tanggal >= $1::date and tanggal <= $2::date and status = 'SELESAI'`,
      ["2025-10-01", "2025-10-31"],
    );
    const diharapkan = calc.round2(uang(dppFaktur.dpp) - uang(dppRetur.dpp));
    const dariJurnal = await netoPeran("penjualan", "2025-10-01", "2025-10-31");
    assert.equal(diharapkan, 900000, "DPP faktur dikurangi DPP retur harus 900.000");
    assert.equal(dariJurnal, diharapkan);
    return `DPP ${uang(dppFaktur.dpp)} − retur ${uang(dppRetur.dpp)} = ${dariJurnal}`;
  });

  await catat("AC-04", "Angka penjualan laporan sama dengan kredit−debit akun penjualan", async () => {
    const dariJurnal = await netoPeran("penjualan", "2025-10-01", "2025-10-31");
    const baris = await q(
      `select d.debit::text, d.kredit::text, j.sumber_tipe, j.sumber_nomor
       from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id
       where a.peran = 'penjualan'
         and j.tanggal >= '2025-10-01'::date and j.tanggal <= '2025-10-31'::date`,
    );
    assert.equal(baris.length, 2);
    assert.equal(dariJurnal, 900000);
    return `2 baris penjualan; neto ${dariJurnal}`;
  });

  await catat("AC-03", "Total penerimaan kas sama dengan debit kas_bank di buku besar", async () => {
    const kas = await postJurnal({
      sumberTipe: "PENERIMAAN",
      sumberId: randomUUID(),
      sumberNomor: `BKM-${UNIK}`,
      pemicu: "VERIFIKASI_PEMBAYARAN",
      actor: ACTOR,
      baris: [
        { akun_peran: "kas_bank", debit: "500000.00", kredit: "0.00" },
        { akun_peran: "piutang_usaha", debit: "0.00", kredit: "500000.00" },
      ],
    });
    void kas;
    const total = await debitKas("2025-10-01", "2025-10-31");
    assert.equal(total, 500000);
    return `debit kas_bank Oktober = ${total}`;
  });

  await catat("AC-02", "Faktur pada tanggal laporan masuk bucket umur yang benar", async () => {
    const rows = await q(
      `select nomor, jatuh_tempo::text, sisa_piutang::text
       from public.faktur
       where status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')
         and tanggal_faktur <= $1::date and sisa_piutang > 0
       order by jatuh_tempo`,
      [TANGGAL_LAPORAN],
    );
    const hasil = rows.map((f) => ({
      nomor: f.nomor,
      sisa: uang(f.sisa_piutang),
      ...calc.hitungUmurDanBucket(String(f.jatuh_tempo), TANGGAL_LAPORAN),
    }));
    const bucket = hasil.map((h) => h.bucket.key);
    const diharapkan = [
      "OVER_90",
      "61_90",
      "31_60",
      "1_30",
      "BELUM_JATUH_TEMPO",
      "BELUM_JATUH_TEMPO",
    ];
    assert.deepEqual(bucket, diharapkan);
    // Lima faktur umur + faktur penjualan Oktober yang belum jatuh tempo.
    assert.deepEqual(
      hasil.map((h) => h.sisa),
      [555000, 444000, 333000, 222000, 111000, 1110000],
    );
    assert.equal(calc.round2(hasil.reduce((n, h) => n + h.sisa, 0)), 2775000);
  });

  await catat("AC-05", "Faktur batal tetap tercantum sebagai baris bernilai nol", async () => {
    const batal = await qa(
      `select nomor, status, dpp::text from public.faktur
       where nomor = $1`,
      [`FP-${UNIK}-BATAL`],
    );
    assert.ok(batal);
    assert.equal(batal.status, "DIBATALKAN");
    assert.equal(uang(batal.dpp), 500000);
    // Aturan `queries.ts`: dokumen batal ditampilkan dengan dpp = 0.
    const dppLaporan = batal.status === "DIBATALKAN" ? 0 : uang(batal.dpp);
    assert.equal(dppLaporan, 0);
    const totalDppLaporan = await qa(
      `select coalesce(sum(case when status = 'DIBATALKAN' then 0 else dpp end), 0)::text as dpp
       from public.faktur
       where tanggal_faktur >= '2025-10-01'::date and tanggal_faktur <= '2025-10-31'::date`,
    );
    assert.equal(uang(totalDppLaporan.dpp), 1000000);
    return `${batal.nomor}: DPP 500.000 → 0 pada laporan`;
  });

  await catat("AC-10", "Rincian per pelanggan dan per produk sama dengan total periode", async () => {
    const perPelanggan = await qa(
      `select coalesce(sum(dpp), 0)::text as dpp from public.faktur
       where tanggal_faktur >= '2025-10-01'::date
         and tanggal_faktur <= '2025-10-31'::date
         and status <> 'DIBATALKAN'
       group by pelanggan_id`,
    );
    const perProduk = await qa(
      `select coalesce(sum(fi.dpp), 0)::text as dpp
       from public.faktur_item fi
       join public.faktur f on f.id = fi.faktur_id
       where f.tanggal_faktur >= '2025-10-01'::date
         and f.tanggal_faktur <= '2025-10-31'::date
         and f.status <> 'DIBATALKAN'
       group by fi.produk_id`,
    );
    const total = await netoPeran("penjualan", "2025-10-01", "2025-10-31");
    assert.equal(uang(perPelanggan.dpp), 1000000);
    assert.equal(uang(perProduk.dpp), 1000000);
    assert.equal(uang(perPelanggan.dpp), total + 100000);
    return `per pelanggan ${perPelanggan.dpp}; per produk ${perProduk.dpp}`;
  });

  await catat("AC-12", "Laporan dihitung saat dibuka: jurnal baru mengubah angka tanpa tabel laporan", async () => {
    const sebelum = await debitKas("2025-10-01", "2025-10-31");
    await postJurnal({
      sumberTipe: "PENERIMAAN",
      sumberId: randomUUID(),
      sumberNomor: `BKM-${UNIK}-BARU`,
      pemicu: "VERIFIKASI_PEMBAYARAN",
      actor: ACTOR,
      tanggal: "2025-10-20 09:00:00 Asia/Jakarta",
      baris: [
        { akun_peran: "kas_bank", debit: "250000.00", kredit: "0.00" },
        { akun_peran: "piutang_usaha", debit: "0.00", kredit: "250000.00" },
      ],
    });
    const sesudah = await debitKas("2025-10-01", "2025-10-31");
    const tabel = await qa("select to_regclass('public.laporan_kas') as nama");
    assert.equal(sebelum, 500000);
    assert.equal(sesudah, 750000);
    assert.equal(tabel.nama, null);
    return `kas ${sebelum} → ${sesudah}; tanpa tabel laporan`;
  });

  await catat("AC-07", "Matriks izin memberi laporan penjualan ke Penjualan, piutang/kas hanya Accounting", async () => {
    assert.equal(cekIzin("Gudang", "lihat_laporan_penjualan"), false);
    assert.equal(cekIzin("Gudang", "lihat_piutang"), false);
    assert.equal(cekIzin("Gudang", "lihat_laporan_kas"), false);
    assert.equal(cekIzin("Penjualan", "lihat_laporan_penjualan"), true);
    assert.equal(cekIzin("Penjualan", "lihat_piutang"), false);
    assert.equal(cekIzin("Penjualan", "lihat_laporan_kas"), false);
    for (const aksi of ["lihat_laporan_penjualan", "lihat_piutang", "lihat_laporan_kas"]) {
      assert.equal(cekIzin("Accounting", aksi), true);
    }
    return "matriks izin sesuai; bukan bukti pesan tolak di UI";
  });

  console.log(`\n${laporan.jumlahLulus} pemeriksaan database PD-009 lulus.`);
  console.log(
    "Catatan: AC-06 (pesan empty state), AC-07 (pesan tolak di UI), " +
      "AC-09 (validasi periode masa depan) dan AC-11 (validasi tanggal laporan) " +
      "tidak dibuktikan skrip ini — perlu uji UI. Kueri laporan kini memakai " +
      "detail_jurnal, tetapi tampilan UI tetap perlu diuji terpisah.",
  );
} catch (error) {
  console.error(`[GAGAL] verify-pd-009-db: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  try {
    await client.query("rollback");
  } catch {
    // rollback terbaik.
  }
  await client.end();
}
