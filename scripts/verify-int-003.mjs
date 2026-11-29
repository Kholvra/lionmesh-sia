#!/usr/bin/env node
// INT-003 — rekonsiliasi stok vs jurnal (AC-01 … AC-11).
//
// Prasyarat: pnpm db:reset && pnpm db:seed:local (DB lokal, bukan produksi).
// Jalankan: node scripts/verify-int-003.mjs
//
// Semua fixture dan selisih uji ditulis di dalam SATU transaksi lalu di-rollback
// di finally.AC-08/09 memakai savepoint; DDL pada AC-09 ikut hilang saat
// savepoint di-rollback. Guard residu memakai koneksi terpisah setelah rollback.
// Logika yang diuji adalah fungsi core yang sama dengan layar /laporan/rekonsiliasi-stok.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { buatLaporan } from "./lib/harness.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { muatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "Verifikasi INT-003 hanya boleh berjalan pada database lokal.",
);

const A = {
  ACCOUNTING: "f0080000-0000-4000-8100-000000000007",
};
const SATUAN = "f0080000-0000-4000-8000-000000000001";
const GUDANG_UTAMA = "f0080000-0000-4000-8000-000000000002";

const client = new Client({ connectionString: DB_URL });
const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const muatLedger = (nama) =>
  muatTs(
    `../src/core/ledger/${nama}.ts`,
    () => {
      throw new Error(`Impor ledger tak terduga pada ${nama}.ts`);
    },
    import.meta.url,
  );
const modulRekonsiliasi = muatTs(
  "../src/core/inventory/rekonsiliasi-stok.ts",
  (spesifikasi) => {
    if (spesifikasi.endsWith("/money.ts")) return muatLedger("money");
    if (spesifikasi.endsWith("/rules.ts")) return muatLedger("rules");
    throw new Error(`Impor core tak terduga: ${spesifikasi}`);
  },
  import.meta.url,
);
const hitungRekonsiliasiStok = modulRekonsiliasi.hitungRekonsiliasiStok;

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

/** jsonb args must be serialized: pg otherwise treats objects as records. */
async function rpc(fn, types, args) {
  const values = args.map((arg, index) => {
    const tipe = String(types[index] ?? "").toLowerCase();
    if ((tipe === "json" || tipe === "jsonb") && arg !== null && typeof arg === "object") {
      return JSON.stringify(arg);
    }
    return arg;
  });
  const placeholders = args
    .map((_, index) => `$${index + 1}::${types[index]}`)
    .join(", ");
  const { rows } = await client.query(
    `select public.${fn}(${placeholders}) as hasil`,
    values,
  );
  return rows[0].hasil;
}

async function tanpaSesi(jalankan) {
  await client.query("savepoint int003_tanpa_sesi");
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
    await client.query("rollback to savepoint int003_tanpa_sesi");
    await client.query("release savepoint int003_tanpa_sesi");
    throw galat;
  }
  await client.query("release savepoint int003_tanpa_sesi");
  return hasil;
}

/** Every injected failure lives inside a savepoint, even DDL (AC-09). */
async function denganSavepoint(nama, jalankan) {
  await client.query(`savepoint ${nama}`);
  let hasil;
  let galat;
  try {
    hasil = await jalankan();
  } catch (error) {
    galat = error;
  }
  await client.query(`rollback to savepoint ${nama}`);
  await client.query(`release savepoint ${nama}`);
  if (galat) throw galat;
  return hasil;
}

async function snapshot() {
  return qa(
    `select
       (select count(*)::int from public.mutasi_stok) as mutasi,
       (select coalesce(sum(qty), 0)::text from public.mutasi_stok) as mutasi_qty,
       (select count(*)::int from public.saldo_stok) as saldo,
       (select coalesce(sum(qty), 0)::text from public.saldo_stok) as saldo_qty,
       (select coalesce(sum(nilai), 0)::text from public.saldo_stok) as saldo_nilai,
       (select count(*)::int from public.jurnal) as jurnal,
       (select count(*)::int from public.detail_jurnal) as detail,
       (select coalesce(sum(debit), 0)::text from public.detail_jurnal) as debit,
       (select coalesce(sum(kredit), 0)::text from public.detail_jurnal) as kredit`,
  );
}

/** Read model shaped exactly like the core queries consumed by the screen. */
async function bacaData() {
  const [saldo, mutasi, produk, gudang, akun, jurnal] = await Promise.all([
    q(
      `select produk_id::text as "produkId", gudang_id::text as "gudangId",
              qty::text, nilai::text, harga_rata::text as "hargaRata"
       from public.saldo_stok order by 1, 2`,
    ),
    q(
      `select id::text, produk_id::text as "produkId", gudang_id::text as "gudangId",
              tanggal::text, qty::text, sumber_tipe as "sumberTipe"
       from public.mutasi_stok order by tanggal, id`,
    ),
    q(
      `select id::text, kode, nama from public.produk order by kode`,
    ),
    q(
      `select id::text, kode, nama from public.gudang order by kode`,
    ),
    q(
      `select nomor, peran from public.akun where aktif = true order by nomor`,
    ),
    q(
      `select a.peran as "akunPeran", d.debit::text, d.kredit::text
       from public.detail_jurnal d
       join public.akun a on a.id = d.akun_id`,
    ),
  ]);
  return { saldo, mutasi, produk, gudang, akun, jurnal };
}

async function jalankanRekonsiliasi() {
  return hitungRekonsiliasiStok(await bacaData());
}

function cariSelisih(hasil, jenis, produk, gudang) {
  const ditemukan = hasil.selisih.find(
    (item) =>
      item.jenis === jenis &&
      (produk === undefined || item.produk === produk) &&
      (gudang === undefined || item.gudang === gudang),
  );
  assert.ok(
    ditemukan,
    `Selisih ${jenis} untuk ${produk ?? "semua"} / ${gudang ?? "semua"} tidak tampil: ${JSON.stringify(hasil.selisih)}`,
  );
  return ditemukan;
}

async function mutasiMasuk({ produkId, gudangId, qty, harga, tanggal, sumberId }) {
  const hasil = await rpc(
    "catat_mutasi_stok",
    ["uuid", "uuid", "timestamptz", "text", "numeric", "numeric", "text", "uuid", "text", "uuid"],
    [
      produkId,
      gudangId,
      tanggal,
      "MASUK",
      String(qty),
      String(harga),
      "INT003_UJI",
      sumberId ?? randomUUID(),
      "Fixtures rekonsiliasi INT-003",
      A.ACCOUNTING,
    ],
  );
  assert.ok(hasil?.saldo, "catat_mutasi_stok gagal");
  return hasil;
}

async function postJurnal({ tanggal, tipe, nomor, baris }) {
  const hasil = await rpc(
    "post_journal",
    ["timestamptz", "text", "uuid", "text", "text", "jsonb", "text", "uuid", "uuid"],
    [
      tanggal,
      tipe,
      randomUUID(),
      nomor,
      "INT003_UJI",
      baris,
      "IDR",
      A.ACCOUNTING,
      null,
    ],
  );
  assert.ok(hasil?.jurnal_id, `post_journal ${nomor} gagal`);
  return hasil;
}

function jurnalMasuk(peran, nilai) {
  return [
    { akun_peran: peran, debit: String(nilai), kredit: "0" },
    { akun_peran: "kas_bank", debit: "0", kredit: String(nilai) },
  ];
}

function jurnalKeluar(peran, nilai) {
  return [
    { akun_peran: "kas_bank", debit: String(nilai), kredit: "0" },
    { akun_peran: peran, debit: "0", kredit: String(nilai) },
  ];
}

async function siapkanFixture() {
  const tag = randomUUID().slice(0, 8).toUpperCase();
  const sumberJurnal = `INT003_${tag}`;
  await q(
    `insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak)
     values ($1, $2, null)`,
    [sumberJurnal, "Uji rekonsiliasi INT-003"],
  );

  const [{ id: produkBahanId }, { id: produkJadiId }] = await q(
    `insert into public.produk (kode, nama, satuan_dasar_id, tipe, aktif)
     values ($1, $2, $3, 'bahan', true), ($4, $5, $3, 'barang_jadi', true)
     returning id`,
    [
      `INT003-BAHAN-${tag}`,
      "Bahan uji INT-003",
      SATUAN,
      `INT003-JADI-${tag}`,
      "Barang jadi uji INT-003",
    ],
  );

  const gudangRows = await q(
    `insert into public.gudang (kode, nama, aktif)
     values ($1, $2, true) returning id`,
    [`INT003-GUDANG-${tag}`, "Gudang uji INT-003"],
  );
  const gudangKeduaId = gudangRows[0].id;

  const t1 = "2041-05-15 09:00:00 Asia/Jakarta";
  const t2 = "2041-05-15 09:05:00 Asia/Jakarta";
  const t3 = "2041-05-15 09:10:00 Asia/Jakarta";
  const t4 = "2041-05-15 09:15:00 Asia/Jakarta";
  await tanpaSesi(() =>
    mutasiMasuk({ produkId: produkBahanId, gudangId: GUDANG_UTAMA, qty: 10, harga: 100, tanggal: t1 }),
  );
  await postJurnal({ tanggal: t1, tipe: sumberJurnal, nomor: `INT003-${tag}-M1`, baris: jurnalMasuk("persediaan_bahan", 1000) });

  await tanpaSesi(() =>
    mutasiMasuk({ produkId: produkBahanId, gudangId: gudangKeduaId, qty: 4, harga: 50, tanggal: t2 }),
  );
  await postJurnal({ tanggal: t2, tipe: sumberJurnal, nomor: `INT003-${tag}-M2`, baris: jurnalMasuk("persediaan_bahan", 200) });

  await tanpaSesi(() =>
    mutasiMasuk({ produkId: produkJadiId, gudangId: GUDANG_UTAMA, qty: 2, harga: 250, tanggal: t3 }),
  );
  await postJurnal({ tanggal: t3, tipe: sumberJurnal, nomor: `INT003-${tag}-M3`, baris: jurnalMasuk("persediaan_barang_jadi", 500) });

  // Opname uji: qty fisik 8 terhadap saldo 10 → selisih -2 dan mutasi PENYESUAIAN.
  const opname = await tanpaSesi(() =>
    rpc(
      "opname_stok",
      ["uuid", "uuid", "numeric", "text", "timestamptz", "uuid", "uuid"],
      [produkBahanId, GUDANG_UTAMA, 8, "Opname uji INT-003", t4, randomUUID(), A.ACCOUNTING],
    ),
  );
  assert.equal(Number(opname.selisih), -2, "Opname uji tidak punya selisih");
  await postJurnal({
    tanggal: t4,
    tipe: sumberJurnal,
    nomor: `INT003-${tag}-OPNAME`,
    baris: jurnalKeluar("persediaan_bahan", Number(opname.nilai_penyesuaian)),
  });

  // D-50: gudang tetap dihitung setelah dinonaktifkan.
  await q("update public.gudang set aktif = false where id = $1", [gudangKeduaId]);

  const produkKodeBahan = (await qa("select kode from public.produk where id = $1", [produkBahanId])).kode;
  const produkKodeJadi = (await qa("select kode from public.produk where id = $1", [produkJadiId])).kode;
  const gudangKodeKedua = (await qa("select kode from public.gudang where id = $1", [gudangKeduaId])).kode;

  return {
    tag,
    sumberJurnal,
    produkBahanId,
    produkJadiId,
    produkKodeBahan,
    produkKodeJadi,
    gudangKeduaId,
    gudangKodeKedua,
    gudangUtamaKode: (await qa("select kode from public.gudang where id = $1", [GUDANG_UTAMA])).kode,
  };
}

async function ubahSaldo(produkId, gudangId, { qty, nilai }) {
  const set = [];
  const params = [produkId, gudangId];
  if (qty !== undefined) {
    params.push(String(qty));
    set.push(`qty = qty + $${params.length}`);
  }
  if (nilai !== undefined) {
    params.push(String(nilai));
    set.push(`nilai = nilai + $${params.length}`);
  }
  await q(
    `update public.saldo_stok set ${set.join(", ")} where produk_id = $1 and gudang_id = $2`,
    params,
  );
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

  const f = await siapkanFixture();
  const bersih = await jalankanRekonsiliasi();

  await catat("AC-01", "Qty saldo sama dengan jumlah mutasi per produk dan gudang", async () => {
    assert.equal(bersih.status, "lulus", `Data uji bersih tidak lulus: ${JSON.stringify(bersih.selisih)}`);
    const baris = bersih.baris.find(
      (item) => item.produkId === f.produkBahanId && item.gudangId === GUDANG_UTAMA,
    );
    assert.equal(baris?.qtySaldo, "8.0000");
    assert.equal(baris?.qtyMutasi, "8.0000");
    return `${bersih.baris.length} pasangan cocok; contoh ${baris.produkKode}/${baris.gudangKode} = ${baris.qtySaldo}`;
  });

  await catat("AC-02", "Nilai saldo sama dengan qty × harga rata, toleransi nol", async () => {
    const baris = bersih.baris.find(
      (item) => item.produkId === f.produkBahanId && item.gudangId === GUDANG_UTAMA,
    );
    assert.equal(baris.nilaiSaldoCents, baris.nilaiHitungCents);
    const pesan = await denganSavepoint("int003_ac02", async () => {
      await ubahSaldo(f.produkBahanId, GUDANG_UTAMA, { nilai: "0.01" });
      const hasil = await jalankanRekonsiliasi();
      const selisih = cariSelisih(hasil, "nilai_saldo", f.produkKodeBahan, f.gudangUtamaKode);
      assert.equal(selisih.selisih, "+0.01");
      return selisih.selisih;
    });
    return `Nilai 800,00 = 8,0000 × 100,0000; selisih 0,01 tampil: ${pesan}`;
  });

  await catat("AC-03", "Total persediaan di neraca sama dengan total saldo", async () => {
    assert.equal(
      bersih.ringkasan.totalSaldoCents,
      bersih.ringkasan.totalJurnalPersediaanCents,
    );
    const pesan = await denganSavepoint("int003_ac03", async () => {
      await postJurnal({
        tanggal: "2041-05-15 09:30:00 Asia/Jakarta",
        tipe: f.sumberJurnal,
        nomor: `INT003-${f.tag}-AC03`,
        baris: [
          { akun_peran: "persediaan_bahan", debit: "0.01", kredit: "0" },
          { akun_peran: "kas_bank", debit: "0", kredit: "0.01" },
        ],
      });
      const hasil = await jalankanRekonsiliasi();
      const selisih = cariSelisih(hasil, "jurnal_persediaan", "Semua produk", "Semua gudang");
      assert.equal(selisih.selisih, "-0.01");
      return selisih.selisih;
    });
    return `Saldo ${bersih.ringkasan.totalSaldoCents} sen = jurnal ${bersih.ringkasan.totalJurnalPersediaanCents} sen; selisih uji ${pesan}`;
  });

  await catat("AC-04", "Setiap selisih tampil dengan produk, gudang, dan nilai selisih", async () => {
    const hasil = await denganSavepoint("int003_ac04", async () => {
      await ubahSaldo(f.produkBahanId, GUDANG_UTAMA, { qty: "0.0001", nilai: "0.02" });
      return jalankanRekonsiliasi();
    });
    assert.ok(hasil.selisih.length >= 2, "Daftar selisih kosong");
    for (const item of hasil.selisih) {
      assert.ok(item.produk.length > 0 && item.gudang.length > 0, "Label produk/gudang kosong");
      assert.match(item.selisih, /^[+-]?\d+\.\d+$/, "Nilai selisih tidak tampil");
    }
    assert.equal(cariSelisih(hasil, "qty_mutasi", f.produkKodeBahan, f.gudangUtamaKode).selisih, "+0.0001");
    assert.equal(cariSelisih(hasil, "nilai_saldo", f.produkKodeBahan, f.gudangUtamaKode).selisih, "+0.01");
    assert.equal(cariSelisih(hasil, "jurnal_persediaan", "Semua produk", "Semua gudang").selisih, "+0.02");
    return `${hasil.selisih.length} selisih, semua berlabel produk/gudang`;
  });

  await catat("AC-05", "Rekonsiliasi tidak mengubah mutasi, saldo, atau jurnal", async () => {
    const sebelum = await snapshot();
    await jalankanRekonsiliasi();
    await jalankanRekonsiliasi();
    assert.deepEqual(await snapshot(), sebelum, "Rekonsiliasi menulis data");
    const [inti, kueri, layar] = await Promise.all([
      readFile(new URL("../src/core/inventory/rekonsiliasi-stok.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/core/inventory/rekonsiliasi-stok-queries.ts", import.meta.url), "utf8"),
      readFile(new URL("../src/app/(app)/laporan/screens/rekonsiliasi-stok.tsx", import.meta.url), "utf8"),
    ]);
    for (const [nama, sumber] of [["inti", inti], ["kueri", kueri]]) {
      assert.doesNotMatch(
        sumber,
        /\b(insert\s+into|update\s+public|delete\s+from)\b/i,
        `${nama} menulis ke database`,
      );
    }
    assert.match(layar, /muatRekonsiliasiStok/, "Layar tidak memakai jalur core");
    return `Snapshot ${JSON.stringify(sebelum)} identik sebelum/sesudah dua kali rekonsiliasi`;
  });

  await catat("AC-06", "Dua kali rekonsiliasi pada data sama identik", async () => {
    const pertama = await jalankanRekonsiliasi();
    const kedua = await jalankanRekonsiliasi();
    assert.deepEqual(
      JSON.parse(JSON.stringify(pertama)),
      JSON.parse(JSON.stringify(kedua)),
      "Hasil dua run berbeda",
    );
    return `${pertama.baris.length} baris dan ${pertama.selisih.length} selisih identik`;
  });

  await catat("AC-07", "Stok fisik hasil opname dibandingkan; tanpa mutasi penyesuaian baru", async () => {
    const sebelumMutasi = (await snapshot()).mutasi;
    const pesan = await denganSavepoint("int003_ac07", async () => {
      await ubahSaldo(f.produkBahanId, GUDANG_UTAMA, { qty: "0.0001" });
      const hasil = await jalankanRekonsiliasi();
      const selisih = cariSelisih(hasil, "stok_fisik", f.produkKodeBahan, f.gudangUtamaKode);
      assert.equal(selisih.selisih, "+0.0001");
      assert.match(selisih.keterangan, /^Stok fisik hasil opname /);
      const sesudahMutasi = (await snapshot()).mutasi;
      assert.equal(sesudahMutasi, sebelumMutasi, "Rekonsiliasi membuat mutasi penyesuaian");
      return `${selisih.nilaiPembanding} vs ${selisih.nilaiSaldo} (${selisih.selisih})`;
    });
    return `Opname uji selisih -2; selisih fisik tampil ${pesan}; mutasi tetap ${sebelumMutasi}`;
  });

  await catat("AC-08", "Akun 120, 121, 122 wajib ada; yang kurang disebut", async () => {
    const pesan = await denganSavepoint("int003_ac08", async () => {
      await q("update public.akun set aktif = false where nomor = '121'");
      const hasil = await jalankanRekonsiliasi();
      assert.equal(hasil.status, "ditolak");
      assert.ok(hasil.akunKurang.includes("121 (Barang dalam proses)"), JSON.stringify(hasil.akunKurang));
      assert.match(hasil.alasan, /121/);
      assert.match(hasil.alasan, /belum ditetapkan/);
      return hasil.alasan;
    });
    return pesan;
  });

  await catat("AC-09", "Saldo negatif tampil sebagai selisih dan tidak diperbaiki", async () => {
    const sebelum = await qa(
      "select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2",
      [f.produkBahanId, GUDANG_UTAMA],
    );
    const pesan = await denganSavepoint("int003_ac09", async () => {
      await q("alter table public.saldo_stok drop constraint ck_saldo_stok_qty_non_negative");
      await ubahSaldo(f.produkBahanId, GUDANG_UTAMA, { qty: "-9" });
      const hasil = await jalankanRekonsiliasi();
      const selisih = cariSelisih(hasil, "saldo_negatif", f.produkKodeBahan, f.gudangUtamaKode);
      assert.equal(selisih.selisih, "-1.0000");
      const sesudah = await qa(
        "select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2",
        [f.produkBahanId, GUDANG_UTAMA],
      );
      assert.deepEqual(sesudah, { qty: "-1.0000" }, "Saldo negatif diperbaiki");
      return `saldo ${sesudah.qty}, selisih ${selisih.selisih}`;
    });
    assert.deepEqual(await qa(
      "select qty::text from public.saldo_stok where produk_id = $1 and gudang_id = $2",
      [f.produkBahanId, GUDANG_UTAMA],
    ), sebelum, "Saldo asal berubah setelah savepoint");
    return `Sebelum ${sebelum.qty}; uji ${pesan}`;
  });

  await catat("AC-10", "Gudang nonaktif dengan saldo tetap jadi baris", async () => {
    const status = await qa("select aktif from public.gudang where id = $1", [f.gudangKeduaId]);
    assert.equal(status.aktif, false);
    const baris = bersih.baris.find(
      (item) => item.gudangId === f.gudangKeduaId && item.produkId === f.produkBahanId,
    );
    assert.ok(baris, `Baris gudang nonaktif tidak ada: ${JSON.stringify(bersih.baris)}`);
    assert.equal(baris.qtySaldo, "4.0000");
    return `${baris.produkKode} / ${baris.gudangKode} qty ${baris.qtySaldo} aktif=false`;
  });

  await catat("AC-11", "Toleransi nol: 0,0001 qty dan 0,01 nilai tampil", async () => {
    const hasil = await denganSavepoint("int003_ac11", async () => {
      await ubahSaldo(f.produkBahanId, GUDANG_UTAMA, { qty: "0.0001", nilai: "0.02" });
      return jalankanRekonsiliasi();
    });
    assert.equal(cariSelisih(hasil, "qty_mutasi").selisih, "+0.0001");
    assert.equal(cariSelisih(hasil, "nilai_saldo").selisih, "+0.01");
    return "qty +0.0001 dan selisih nilai +0.01 (nilai tersimpan +0.02) keduanya tampil";
  });

  console.log(
    `\nRINGKASAN_INT003 ${JSON.stringify({
      pasangan: bersih.baris.length,
      status: bersih.status,
      totalSaldoCents: bersih.ringkasan.totalSaldoCents,
      totalJurnalCents: bersih.ringkasan.totalJurnalPersediaanCents,
    })}`,
  );
  console.log(`\n${laporan.jumlahLulus} pemeriksaan lulus (semua tulisan di-rollback).`);
} catch (error) {
  console.error(`\n[INT-003] GAGAL: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  if (transaksiAktif) {
    try {
      await client.query("rollback");
    } catch (error) {
      console.error(
        `\n[INT-003] GAGAL: rollback gagal: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exitCode = 1;
    }
  }
  await client.end().catch(() => {});
}

// Koneksi terpisah membuktikan rollback menghapus semua fixture uji.
if (awal) {
  const cek = new Client({ connectionString: DB_URL });
  try {
    await cek.connect();
    const { rows } = await cek.query(
      `select
         (select count(*)::int from public.mutasi_stok) as mutasi,
         (select count(*)::int from public.saldo_stok) as saldo,
         (select count(*)::int from public.jurnal) as jurnal,
         (select count(*)::int from public.detail_jurnal) as detail`,
    );
    const sisa = rows[0];
    console.log(`RESIDU_INT003 ${JSON.stringify(sisa)}`);
    if (
      sisa.mutasi !== awal.mutasi ||
      sisa.saldo !== awal.saldo ||
      sisa.jurnal !== awal.jurnal ||
      sisa.detail !== awal.detail
    ) {
      console.error(
        `\n[INT-003] GAGAL: residu setelah rollback — awal ${JSON.stringify(awal)}, akhir ${JSON.stringify(sisa)}\n`,
      );
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(
      `\n[INT-003] GAGAL: cek residu gagal: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  } finally {
    await cek.end().catch(() => {});
  }
}
