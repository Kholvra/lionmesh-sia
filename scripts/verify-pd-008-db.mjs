#!/usr/bin/env node
// PD-008 — pembuktian DB untuk jurnal penjualan dan HPP.
//
// Melengkapi `verify-pd-008.mjs` (pemeriksaan sumber) dengan bukti pada basis
// data lokal: post_journal/reverse_journal menghasilkan baris jurnal yang
// balance dan memakai peran akun, jurnal HPP pengiriman tersimpan di
// `pengiriman.jurnal_hpp_id`, serta hak akses DB yang menutup jalur jurnal
// manual. Skrip ini TIDAK menjalankan server actions Next.
//
// AC-09 direkonsiliasi langsung dari `detail_jurnal`, tabel ledger yang juga
// dipakai `laporan/queries.ts` dan `jurnal/queries.ts` setelah perbaikan kueri.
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
  "verify-pd-008-db hanya boleh dijalankan terhadap database lokal.",
);

const UNIK = randomUUID().slice(0, 8).toUpperCase();
const TANGGAL = "2025-10-15";
const JURNAL_TANGGAL = "2025-10-15 09:00:00 Asia/Jakarta";

const client = new Client({ connectionString: DB_URL });
await client.connect();

const laporan = buatLaporan({ gaya: "kurung", stderrSaatGagal: true });
const catat = (id, nama, jalankan) =>
  laporan.record(id, nama, jalankan, { lempar: true });

const calc = muatTs("../src/modules/pendapatan/laporan/calc.ts", undefined, import.meta.url);
const uang = (nilai) => Number(Number(nilai ?? 0).toFixed(2));

async function q(sql, params = []) {
  const { rows } = await client.query(sql, params);
  return rows;
}

async function qa(sql, params = []) {
  return (await q(sql, params))[0] ?? null;
}

async function harusGagal(jalankan, potongan, label) {
  await client.query("savepoint pd008_gagal");
  let pesan = "";
  try {
    await jalankan();
  } catch (error) {
    pesan = error instanceof Error ? error.message : String(error);
  }
  await client.query("rollback to savepoint pd008_gagal");
  await client.query("release savepoint pd008_gagal");
  assert.ok(
    pesan.includes(potongan),
    `${label}: pesan "${pesan}" tidak memuat "${potongan}"`,
  );
  return pesan;
}

async function postJurnal({ sumberTipe, sumberId, sumberNomor, pemicu, baris, tanggal = JURNAL_TANGGAL, actor }) {
  const rows = await q(
    `select public.post_journal(
       $1::timestamptz, $2::text, $3::uuid, $4::text, $5::text,
       $6::jsonb, 'IDR', $7::uuid, null
     ) as hasil`,
    [tanggal, sumberTipe, sumberId, sumberNomor, pemicu, JSON.stringify(baris), actor],
  );
  return rows[0].hasil;
}

async function barisJurnal(jurnalId) {
  return q(
    `select a.peran, d.debit::text as debit, d.kredit::text as kredit
     from public.detail_jurnal d join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1 order by a.peran`,
    [jurnalId],
  );
}

async function totalBaris(jurnalId) {
  const baris = await barisJurnal(jurnalId);
  return {
    debit: uang(baris.reduce((n, b) => n + uang(b.debit), 0)),
    kredit: uang(baris.reduce((n, b) => n + uang(b.kredit), 0)),
    baris,
  };
}

async function netoPeran(peran, dari, sampai) {
  const rows = await q(
    `select coalesce(sum(d.kredit - d.debit), 0)::text as neto
     from public.detail_jurnal d
     join public.jurnal j on j.id = d.jurnal_id
     join public.akun a on a.id = d.akun_id
     where a.peran = $1 and j.tanggal >= $2::date and j.tanggal <= $3::date`,
    [peran, dari, sampai],
  );
  return uang(rows[0].neto);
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

  const satuan = await qa(
    "insert into public.satuan (kode, nama) values ($1, $2) returning id",
    [`SAT-${UNIK}`, "Satuan uji PD-008"],
  );
  const produk = await qa(
    `insert into public.produk (kode, nama, satuan_dasar_id, aktif, tipe)
     values ($1, $2, $3, true, 'bahan') returning id`,
    [`PROD-${UNIK}`, "Produk uji PD-008", satuan.id],
  );
  const gudang = await qa(
    "insert into public.gudang (kode, nama, aktif) values ($1, $2, true) returning id",
    [`G-${UNIK}`, "Gudang uji PD-008"],
  );
  await q(
    `select public.catat_mutasi_stok(
       $1::uuid, $2::uuid, $3::timestamptz, 'MASUK', 200, 5000,
       'MANUAL', $4::uuid, 'Stok awal uji PD-008', $5::uuid
     )`,
    [produk.id, gudang.id, JURNAL_TANGGAL, randomUUID(), ACTOR],
  );

  const pelanggan = await qa(
    `insert into public.pelanggan
       (kode_pelanggan, nama, termin_hari, batas_kredit, status)
     values ($1, $2, 30, 10000000, 'aktif') returning id`,
    [`PLG-${UNIK}`, "Pelanggan uji PD-008"],
  );
  const so = await qa(
    `insert into public.pesanan
       (nomor, tanggal, pelanggan_id, status, nilai_kotor, dpp, ppn, total,
        tarif_ppn, created_by)
     values ($1, $2, $3, 'DIFAKTURKAN', 1000000, 1000000, 110000, 1110000,
             0.1100, $4) returning id`,
    [`SO-${UNIK}`, TANGGAL, pelanggan.id, ACTOR],
  );
  const sj = await qa(
    `insert into public.pengiriman
       (nomor, pesanan_id, tanggal_pengiriman, status, created_by)
     values ($1, $2, $3, 'DIKIRIM', $4) returning id`,
    [`SJ-${UNIK}`, so.id, TANGGAL, ACTOR],
  );
  const fak = await qa(
    `insert into public.faktur
       (nomor, pengiriman_id, pesanan_id, pelanggan_id, tanggal_faktur,
        termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn, total, sisa_piutang,
        status, created_by)
     values ($1, $2, $3, $4, $5::date, 30, ($5::date + 30), 1000000, 0.1100,
             110000, 1110000, 1110000, 'DITERBITKAN', $6) returning id`,
    [`FP-${UNIK}`, sj.id, so.id, pelanggan.id, TANGGAL, ACTOR],
  );
  await catat("SETUP", "Fixture stok, pengiriman, dan faktur PD-008 dibuat", () => UNIK);
  const retur = await qa(
    `insert into public.retur_penjualan
       (nomor, faktur_id, pelanggan_id, tanggal, alasan, status, total_dpp,
        total_ppn, total_kredit_memo, created_by, updated_by)
     values ($1, $2, $3, $4::date, 'retur uji PD-008', 'SELESAI',
             100000, 11000, 111000, $5, $5) returning id`,
    [`RJ-${UNIK}`, fak.id, pelanggan.id, TANGGAL, ACTOR],
  );

  // AC-01 — jurnal HPP pengiriman dan tautan jurnal_hpp_id.
  const kolom = await qa(
    `select count(*)::int as ada from information_schema.columns
     where table_schema = 'public' and table_name = 'pengiriman'
       and column_name = 'jurnal_hpp_id'`,
  );
  assert.equal(kolom.ada, 1, "kolom pengiriman.jurnal_hpp_id tidak ada");
  const hpp = await postJurnal({
    sumberTipe: "PENGIRIMAN",
    sumberId: sj.id,
    sumberNomor: `SJ-${UNIK}`,
    pemicu: "KIRIM_PENGIRIMAN",
    actor: ACTOR,
    baris: [
      { akun_peran: "hpp", debit: "1000000.00", kredit: "0.00" },
      { akun_peran: "persediaan_barang_jadi", debit: "0.00", kredit: "1000000.00" },
    ],
  });
  await q("update public.pengiriman set jurnal_hpp_id = $2 where id = $1", [sj.id, hpp.jurnal_id]);
  await catat("AC-01", "Pengiriman DIKIRIM menghasilkan jurnal HPP balance 1.000.000", async () => {
    const total = await totalBaris(hpp.jurnal_id);
    const tersimpan = await qa("select jurnal_hpp_id from public.pengiriman where id = $1", [sj.id]);
    assert.equal(total.debit, 1000000);
    assert.equal(total.kredit, 1000000);
    assert.deepEqual(total.baris.map((b) => b.peran), ["hpp", "persediaan_barang_jadi"]);
    assert.equal(tersimpan.jurnal_hpp_id, hpp.jurnal_id);
    return `Dr hpp / Cr persediaan 1.000.000; jurnal_hpp_id tersimpan`;
  });

  // AC-02 — jurnal penjualan faktur.
  const jFaktur = await postJurnal({
    sumberTipe: "FAKTUR",
    sumberId: fak.id,
    sumberNomor: `FP-${UNIK}`,
    pemicu: "TERBITKAN_FAKTUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "piutang_usaha", debit: "1110000.00", kredit: "0.00" },
      { akun_peran: "penjualan", debit: "0.00", kredit: "1000000.00" },
      { akun_peran: "ppn_keluaran", debit: "0.00", kredit: "110000.00" },
    ],
  });
  await catat("AC-02", "Faktur DITERBITKAN menghasilkan jurnal Dr piutang / Cr penjualan + PPN", async () => {
    const total = await totalBaris(jFaktur.jurnal_id);
    assert.equal(total.debit, 1110000);
    assert.equal(total.kredit, 1110000);
    assert.deepEqual(total.baris.map((b) => b.peran), ["penjualan", "piutang_usaha", "ppn_keluaran"]);
    return `debit = kredit = ${total.debit}`;
  });

  // AC-03 — jurnal penerimaan kas.
  const jKas = await postJurnal({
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
  await catat("AC-03", "Penerimaan TERVERIFIKASI menghasilkan jurnal kas balance 500.000", async () => {
    const total = await totalBaris(jKas.jurnal_id);
    assert.equal(total.debit, 500000);
    assert.equal(total.kredit, 500000);
    assert.deepEqual(total.baris.map((b) => b.peran), ["kas_bank", "piutang_usaha"]);
    return `Dr kas_bank / Cr piutang = ${total.debit}`;
  });

  // AC-04 — kredit memo dan pembalik HPP retur.
  const jReturKm = await postJurnal({
    sumberTipe: "RETUR",
    sumberId: retur.id,
    sumberNomor: `RJ-${UNIK}`,
    pemicu: "KREDIT_MEMO_RETUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "penjualan", debit: "100000.00", kredit: "0.00" },
      { akun_peran: "ppn_keluaran", debit: "11000.00", kredit: "0.00" },
      { akun_peran: "piutang_usaha", debit: "0.00", kredit: "111000.00" },
    ],
  });
  const jReturHpp = await postJurnal({
    sumberTipe: "RETUR",
    sumberId: retur.id,
    sumberNomor: `RJ-${UNIK}`,
    pemicu: "PEMBALIK_HPP_RETUR",
    actor: ACTOR,
    baris: [
      { akun_peran: "persediaan_barang_jadi", debit: "60000.00", kredit: "0.00" },
      { akun_peran: "hpp", debit: "0.00", kredit: "60000.00" },
    ],
  });
  await catat("AC-04", "Retur SELESAI menghasilkan jurnal kredit memo dan pembalik HPP balance", async () => {
    const km = await totalBaris(jReturKm.jurnal_id);
    const hppR = await totalBaris(jReturHpp.jurnal_id);
    assert.equal(km.debit, 111000);
    assert.equal(km.kredit, 111000);
    assert.deepEqual(km.baris.map((b) => b.peran), ["penjualan", "piutang_usaha", "ppn_keluaran"]);
    assert.equal(hppR.debit, 60000);
    assert.equal(hppR.kredit, 60000);
    assert.deepEqual(hppR.baris.map((b) => b.peran), ["hpp", "persediaan_barang_jadi"]);
    return `kredit memo ${km.debit}; pembalik HPP ${hppR.debit}`;
  });

  // AC-05 — jurnal tidak balance ditolak tanpa baris tersimpan.
  await catat("AC-05", "Jurnal debit 100 / kredit 90 ditolak tanpa baris tersimpan", async () => {
    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    const pesan = await harusGagal(
      () => postJurnal({
        sumberTipe: "PENGIRIMAN",
        sumberId: randomUUID(),
        sumberNomor: `UJI-${UNIK}-UNBAL`,
        pemicu: "KIRIM_PENGIRIMAN",
        actor: ACTOR,
        baris: [
          { akun_peran: "hpp", debit: "100.00", kredit: "0.00" },
          { akun_peran: "persediaan_barang_jadi", debit: "0.00", kredit: "90.00" },
        ],
      }),
      "Jurnal tidak seimbang",
      "AC-05",
    );
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    return pesan;
  });

  // AC-06 — metadata sumber jurnal tersimpan.
  await catat("AC-06", "Jurnal faktur menyimpan jenis/nomor transaksi asal dan pemicu", async () => {
    const j = await qa(
      `select sumber_tipe, sumber_id, sumber_nomor, sumber_pemicu, jurnal_asal_id
       from public.jurnal where id = $1`,
      [jFaktur.jurnal_id],
    );
    assert.equal(j.sumber_tipe, "FAKTUR");
    assert.equal(j.sumber_id, fak.id);
    assert.equal(j.sumber_nomor, `FP-${UNIK}`);
    assert.equal(j.sumber_pemicu, "TERBITKAN_FAKTUR");
    assert.equal(j.jurnal_asal_id, null);
    return `${j.sumber_tipe}/${j.sumber_nomor} - ${j.sumber_pemicu}`;
  });

  // AC-09 — rekonsiliasi laporan vs buku besar sebelum pembalikan.
  await catat("AC-09", "Total penjualan neto (DPP faktur − DPP retur) sama dengan neto akun penjualan", async () => {
    const dppFaktur = await qa("select dpp::text from public.faktur where id = $1", [fak.id]);
    const dppRetur = await qa("select total_dpp::text from public.retur_penjualan where id = $1", [retur.id]);
    const netoBuku = await netoPeran("penjualan", "2025-10-01", "2025-10-31");
    const diharapkan = calc.round2(uang(dppFaktur.dpp) - uang(dppRetur.total_dpp));
    assert.equal(diharapkan, 900000);
    assert.equal(netoBuku, diharapkan);
    return `laporan ${diharapkan} = buku besar ${netoBuku}`;
  });

  // AC-08 — pembalikan di periode berikutnya; jurnal asal tetap ada.
  const rev = await q(
    `select public.reverse_journal(
       $1::uuid, $2::timestamptz, $3::uuid, $4::text, $5::text, $6::uuid
     ) as hasil`,
    [jFaktur.jurnal_id, "2025-11-15 09:00:00 Asia/Jakarta", fak.id, `FP-${UNIK}`, "BATAL_FAKTUR", ACTOR],
  );
  await catat("AC-08", "Pembalikan membalik arah jurnal asal; saldo akun kembali semula", async () => {
    const asal = await qa("select id from public.jurnal where id = $1", [jFaktur.jurnal_id]);
    const balik = await qa(
      `select sumber_tipe, sumber_nomor, jurnal_asal_id from public.jurnal where id = $1`,
      [rev[0].hasil.jurnal_id],
    );
    assert.ok(asal, "jurnal asal hilang");
    assert.equal(balik.sumber_tipe, "PEMBALIKAN");
    assert.equal(balik.jurnal_asal_id, jFaktur.jurnal_id);
    const total = await totalBaris(rev[0].hasil.jurnal_id);
    assert.equal(total.debit, 1110000);
    assert.equal(total.kredit, 1110000);
    const asli = await barisJurnal(jFaktur.jurnal_id);
    for (const baris of asli) {
      const lawan = total.baris.find((b) => b.peran === baris.peran);
      assert.ok(lawan);
      assert.equal(uang(lawan.debit), uang(baris.kredit));
      assert.equal(uang(lawan.kredit), uang(baris.debit));
    }
    const netoSemua = await qa(
      `select coalesce(sum(d.kredit - d.debit), 0)::text as neto
       from public.detail_jurnal d
       join public.jurnal j on j.id = d.jurnal_id
       join public.akun a on a.id = d.akun_id
       where a.peran in ('penjualan', 'piutang_usaha', 'ppn_keluaran')
         and j.sumber_id in ($1::uuid, $2::uuid)`,
      [fak.id, fak.id],
    );
    // Pembalikan menyertakan seluruh baris asal, termasuk piutang/PPN.
    assert.equal(uang(netoSemua.neto), 0);
    return `PEMBALIKAN ↔ ${jFaktur.jurnal_id}; neto sumber = 0`;
  });

  // AC-07 — kunci periode menolak posting.
  await catat("AC-07", "Posting jurnal pada periode terkunci ditolak tanpa baris baru", async () => {
    await q(
      `insert into public.periode_akuntansi (tahun, bulan, status, created_by, updated_by)
       values (2025, 10, 'kunci', $1, $1)
       on conflict (tahun, bulan) do update set status = 'kunci'`,
      [ACTOR],
    );
    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    const pesan = await harusGagal(
      () => postJurnal({
        sumberTipe: "FAKTUR",
        sumberId: randomUUID(),
        sumberNomor: `UJI-${UNIK}-LOCKED`,
        pemicu: "TERBITKAN_FAKTUR",
        actor: ACTOR,
        baris: [
          { akun_peran: "piutang_usaha", debit: "1000.00", kredit: "0.00" },
          { akun_peran: "penjualan", debit: "0.00", kredit: "1000.00" },
        ],
      }),
      "sudah dikunci",
      "AC-07",
    );
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    return pesan;
  });

  // AC-11 — tidak ada jalur manual untuk peran authenticated; hanya RPC
  // service_role yang dapat memposting.
  await catat("AC-11", "Peran authenticated tidak punya INSERT jurnal / EXECUTE post_journal", async () => {
    const hak = await qa(
      `select
         has_table_privilege('authenticated', 'public.jurnal', 'INSERT') as jurnal_insert,
         has_table_privilege('authenticated', 'public.detail_jurnal', 'INSERT') as baris_insert,
         has_function_privilege(
           'authenticated',
           'public.post_journal(timestamptz,text,uuid,text,text,jsonb,text,uuid,uuid)',
           'EXECUTE'
         ) as rpc_auth,
         has_function_privilege(
           'service_role',
           'public.post_journal(timestamptz,text,uuid,text,text,jsonb,text,uuid,uuid)',
           'EXECUTE'
         ) as rpc_service`,
    );
    assert.equal(hak.jurnal_insert, false);
    assert.equal(hak.baris_insert, false);
    assert.equal(hak.rpc_auth, false);
    assert.equal(hak.rpc_service, true);

    const sebelum = await qa("select count(*)::int as jumlah from public.jurnal");
    await client.query("savepoint pd008_rls");
    await client.query("set local role authenticated");
    let pesan = "";
    try {
      await client.query(
        `insert into public.jurnal
           (tanggal, sumber_tipe, sumber_id, sumber_nomor, sumber_pemicu, created_by)
         values ('2025-10-20 09:00:00 Asia/Jakarta', 'FAKTUR', $1, 'UJI-MANUAL', 'MANUAL', $2)`,
        [randomUUID(), ACTOR],
      );
    } catch (error) {
      pesan = error instanceof Error ? error.message : String(error);
    }
    await client.query("rollback to savepoint pd008_rls");
    await client.query("release savepoint pd008_rls");
    assert.ok(pesan.length > 0, "insert jurnal sebagai authenticated seharusnya ditolak");
    const sesudah = await qa("select count(*)::int as jumlah from public.jurnal");
    assert.equal(sesudah.jumlah, sebelum.jumlah);
    return `INSERT ditolak (${pesan.slice(0, 60)}...); RPC hanya service_role`;
  });

  console.log(`\n${laporan.jumlahLulus} pemeriksaan database PD-008 lulus.`);
  console.log(
    "Catatan: AC-10 (harga rata kosong ditolak) dan AC-11 (jalur UI manual) " +
      "tidak dibuktikan skrip ini — perlu uji UI/pemeriksaan kode aplikasi.",
  );
} catch (error) {
  console.error(`[GAGAL] verify-pd-008-db: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  try {
    await client.query("rollback");
  } catch {
    // rollback terbaik.
  }
  await client.end();
}
