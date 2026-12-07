#!/usr/bin/env node
// ISSUE-03 — alur Pendapatan atomik.
//
// Menjalankan RPC baru langsung di database lokal dalam satu transaksi:
// kirim pengiriman, terbitkan faktur, dan verifikasi pembayaran. Jalur gagal
// dipaksa dengan mengunci periode setelah mutasi stok, lalu dibuktikan tidak
// ada mutasi/jurnal/status yang tersisa. Semua perubahan di-rollback.

import assert from "node:assert/strict";

import { Client } from "pg";

import { ACTOR } from "./dataset/config.mjs";
import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-03 hanya boleh dijalankan terhadap database lokal.",
);

const TANGGAL = "2026-12-31";
const client = new Client({ connectionString: DB_URL });
await client.connect();

const q = async (sql, params = []) => (await client.query(sql, params)).rows;

async function expectError(label, fn) {
  await client.query("savepoint uji");
  let pesan = null;
  try {
    await fn();
  } catch (error) {
    pesan = error.message;
  }
  await client.query("rollback to savepoint uji");
  await client.query("release savepoint uji");
  assert.ok(pesan, `${label}: seharusnya gagal, tetapi berhasil`);
  return pesan;
}

async function buatDokumen(tipe, aktor, nominal) {
  const row = (
    await q("select public.buat_dokumen($1, $2, $3, $4) as hasil", [
      tipe,
      aktor,
      nominal,
      TANGGAL,
    ])
  )[0].hasil;
  return {
    id: row.dokumen.id,
    nomor: row.dokumen.nomor,
    versi: row.dokumen.versi,
  };
}

async function sumberItem() {
  const rows = await q(`
    select pi.pesanan_item_id, pi.produk_id, pi.gudang_id,
           p.pesanan_id, ps.pelanggan_id
    from public.pengiriman_item pi
    join public.pengiriman p on p.id = pi.pengiriman_id
    join public.pesanan ps on ps.id = p.pesanan_id
    join public.saldo_stok s
      on s.produk_id = pi.produk_id and s.gudang_id = pi.gudang_id
    where p.status = 'DITERIMA'
      and ps.status = 'TERKIRIM_SEBAGIAN'
      and s.qty > 5
      and s.harga_rata > 0
    order by s.qty desc
    limit 1
  `);
  assert.equal(rows.length, 1, "sumber item dengan saldo tidak ditemukan");
  return rows[0];
}

async function buatPengiriman(aktor, sumber, denganDokumen) {
  const dok = denganDokumen ? await buatDokumen("SJ", aktor, 0) : null;
  const kirim = (
    await q(
      `insert into public.pengiriman (
         dokumen_id, nomor, pesanan_id, tanggal_pengiriman, status
       ) values ($1, $2, $3, $4, 'DRAFT') returning id, nomor`,
      [dok?.id ?? null, dok?.nomor ?? `PROBE/SJ/${Date.now()}-${Math.random()}`,
       sumber.pesanan_id, TANGGAL],
    )
  )[0];
  const item = (
    await q(
      `insert into public.pengiriman_item (
         pengiriman_id, pesanan_item_id, produk_id, gudang_id, qty
       ) values ($1, $2, $3, $4, 1) returning id`,
      [kirim.id, sumber.pesanan_item_id, sumber.produk_id, sumber.gudang_id],
    )
  )[0];
  return { id: kirim.id, nomor: kirim.nomor, itemId: item.id, dok };
}

async function buatFaktur(sumber, kirim, aktor) {
  const dok = await buatDokumen("FP", aktor, 1110);
  const faktur = (
    await q(
      `insert into public.faktur (
         dokumen_id, nomor, pengiriman_id, pesanan_id, pelanggan_id,
         tanggal_faktur, termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn,
         total, sisa_piutang, status
       ) values ($1, $2, $3, $4, $5, $6, 30, '2027-01-30',
                 1000, 0.11, 110, 1110, 0, 'DRAFT')
       returning id`,
      [dok.id, dok.nomor, kirim.id, sumber.pesanan_id, sumber.pelanggan_id, TANGGAL],
    )
  )[0];
  await q(
    `insert into public.faktur_item (
       faktur_id, pengiriman_item_id, pesanan_item_id, produk_id, qty,
       harga_satuan, diskon_persen, nilai_kotor, nilai_diskon, dpp, ppn, total
     ) values ($1, $2, $3, $4, 1, 1000, 0, 1000, 0, 1000, 110, 1110)`,
    [faktur.id, kirim.itemId, sumber.pesanan_item_id, sumber.produk_id],
  );
  return { id: faktur.id, dok };
}

async function buatPembayaran(sumber, aktorPencatat, nominal) {
  const dok = await buatDokumen("BKM", ACTOR.accounting, nominal);
  const bayar = (
    await q(
      `insert into public.pembayaran (
         dokumen_id, nomor, pelanggan_id, tanggal, nominal, metode,
         nomor_referensi, status, created_by
       ) values ($1, $2, $3, $4, $5, 'Transfer', 'PROBE-03',
                 'DICATAT', $6)
       returning id, nomor`,
      [dok.id, dok.nomor, sumber.pelanggan_id, TANGGAL, nominal, aktorPencatat],
    )
  )[0];
  return { id: bayar.id, nomor: bayar.nomor, dok };
}

try {
  await client.query("begin");

  const sumber = await sumberItem();
  const saldoAwal = (
    await q(
      "select qty::text, nilai::text from public.saldo_stok where produk_id=$1 and gudang_id=$2",
      [sumber.produk_id, sumber.gudang_id],
    )
  )[0];

  // -----------------------------------------------------------------------
  // 1. Kirim pengiriman berhasil: stok, mutasi, jurnal, dan status bersama.
  // -----------------------------------------------------------------------
  const kirim = await buatPengiriman(ACTOR.pengiriman, sumber, true);
  const hasilKirim = (
    await q("select public.kirim_pengiriman($1, $2) as hasil", [
      kirim.id,
      ACTOR.pengiriman,
    ])
  )[0].hasil;

  assert.equal(hasilKirim.status, "DIKIRIM");
  assert.ok(Number(hasilKirim.total_hpp) > 0);

  const statusKirim = (
    await q("select status, jurnal_hpp_id from public.pengiriman where id=$1", [
      kirim.id,
    ])
  )[0];
  assert.equal(statusKirim.status, "DIKIRIM");
  assert.ok(statusKirim.jurnal_hpp_id);

  const mutasi = await q(
    "select qty::text, nilai::text from public.mutasi_stok where sumber_tipe='PENGIRIMAN' and sumber_id=$1",
    [kirim.id],
  );
  assert.equal(mutasi.length, 1);
  assert.equal(Number(mutasi[0].qty), -1);

  const jurnalKirim = await q(
    `select j.id, count(d.id)::int as baris,
            sum(d.debit)::text as debit, sum(d.kredit)::text as kredit
     from public.jurnal j join public.detail_jurnal d on d.jurnal_id=j.id
     where j.sumber_tipe='PENGIRIMAN' and j.sumber_id=$1
     group by j.id`,
    [kirim.id],
  );
  assert.equal(jurnalKirim.length, 1);
  assert.equal(jurnalKirim[0].baris, 2);
  assert.equal(Number(jurnalKirim[0].debit), Number(jurnalKirim[0].kredit));

  const saldoSetelah = (
    await q(
      "select qty::text from public.saldo_stok where produk_id=$1 and gudang_id=$2",
      [sumber.produk_id, sumber.gudang_id],
    )
  )[0];
  assert.equal(Number(saldoSetelah.qty), Number(saldoAwal.qty) - 1);

  const dokKirim = (
    await q("select status, diposting from public.dokumen where id=$1", [
      kirim.dok.id,
    ])
  )[0];
  assert.equal(dokKirim.status, "DIKIRIM");
  assert.equal(dokKirim.diposting, true);

  console.log("[PASS] kirim pengiriman: stok, mutasi, jurnal, dan status atomik");

  const hasilTerima = (
    await q("select public.terima_pengiriman($1, $2, $3, $4) as hasil", [
      kirim.id,
      TANGGAL,
      "Probe Penerima",
      ACTOR.pengiriman,
    ])
  )[0].hasil;
  assert.equal(hasilTerima.status, "DITERIMA");

  const terima = (
    await q(
      "select status, tanggal_terima::text, nama_penerima from public.pengiriman where id=$1",
      [kirim.id],
    )
  )[0];
  assert.equal(terima.status, "DITERIMA");
  assert.equal(terima.nama_penerima, "Probe Penerima");
  assert.equal(
    (
      await q("select status from public.dokumen where id=$1", [kirim.dok.id])
    )[0].status,
    "DITERIMA",
  );

  console.log("[PASS] terima pengiriman: status dokumen dan baris atomik");

  // -----------------------------------------------------------------------
  // 2. Jalur gagal pengiriman: periode dikunci setelah mutasi stok.
  // -----------------------------------------------------------------------
  const kirimGagal = await buatPengiriman(ACTOR.pengiriman, sumber, false);
  await q(
    "update public.periode_akuntansi set status='kunci' where tahun=2026 and bulan=12",
  );
  const pesanGagalKirim = await expectError("kirim pengiriman", () =>
    q("select public.kirim_pengiriman($1, $2)", [
      kirimGagal.id,
      ACTOR.pengiriman,
    ]),
  );
  assert.match(pesanGagalKirim, /ditutup|terkunci|kunci/i);
  await q(
    "update public.periode_akuntansi set status='buka' where tahun=2026 and bulan=12",
  );

  const gagal = (
    await q("select status, jurnal_hpp_id from public.pengiriman where id=$1", [
      kirimGagal.id,
    ])
  )[0];
  assert.equal(gagal.status, "DRAFT");
  assert.equal(gagal.jurnal_hpp_id, null);
  assert.equal(
    (
      await q(
        "select count(*)::int as n from public.mutasi_stok where sumber_tipe='PENGIRIMAN' and sumber_id=$1",
        [kirimGagal.id],
      )
    )[0].n,
    0,
  );
  assert.equal(
    (
      await q(
        "select qty::text from public.saldo_stok where produk_id=$1 and gudang_id=$2",
        [sumber.produk_id, sumber.gudang_id],
      )
    )[0].qty,
    saldoSetelah.qty,
  );

  console.log("[PASS] gagal kirim: tidak ada mutasi, jurnal, atau status tersisa");

  // -----------------------------------------------------------------------
  // 3. Terbitkan faktur berhasil.
  // -----------------------------------------------------------------------
  const faktur = await buatFaktur(sumber, kirim, ACTOR.accounting);
  const hasilFaktur = (
    await q("select public.terbitkan_faktur($1, $2, $3) as hasil", [
      faktur.id,
      "PROBE-03",
      ACTOR.accounting,
    ])
  )[0].hasil;
  assert.equal(hasilFaktur.status, "DITERBITKAN");

  const fakturSetelah = (
    await q(
      "select status, sisa_piutang::text, jurnal_id, nomor_faktur_pajak from public.faktur where id=$1",
      [faktur.id],
    )
  )[0];
  assert.equal(fakturSetelah.status, "DITERBITKAN");
  assert.equal(Number(fakturSetelah.sisa_piutang), 1110);
  assert.ok(fakturSetelah.jurnal_id);
  assert.equal(fakturSetelah.nomor_faktur_pajak, "PROBE-03");

  const jurnalFaktur = await q(
    `select count(d.id)::int as baris,
            sum(d.debit)::text as debit, sum(d.kredit)::text as kredit
     from public.jurnal j join public.detail_jurnal d on d.jurnal_id=j.id
     where j.sumber_tipe='FAKTUR' and j.sumber_id=$1
     group by j.id`,
    [faktur.id],
  );
  assert.equal(jurnalFaktur.length, 1);
  assert.equal(jurnalFaktur[0].baris, 3);
  assert.equal(Number(jurnalFaktur[0].debit), Number(jurnalFaktur[0].kredit));

  const dokFaktur = (
    await q("select status, diposting from public.dokumen where id=$1", [
      faktur.dok.id,
    ])
  )[0];
  assert.equal(dokFaktur.status, "DITERBITKAN");
  assert.equal(dokFaktur.diposting, true);

  console.log("[PASS] terbitkan faktur: jurnal, piutang, dan status atomik");

  // -----------------------------------------------------------------------
  // 4. Jalur gagal faktur: periode dikunci sebelum jurnal.
  // -----------------------------------------------------------------------
  const sumber2 = await sumberItem();
  const kirim2 = await buatPengiriman(ACTOR.pengiriman, sumber2, false);
  await q(
    "update public.pengiriman set status='DITERIMA', tanggal_terima=$2, nama_penerima='Probe' where id=$1",
    [kirim2.id, TANGGAL],
  );
  const fakturGagal = await buatFaktur(sumber2, kirim2, ACTOR.accounting);
  await q("update public.dokumen set status='DITERBITKAN' where id=$1", [
    fakturGagal.dok.id,
  ]);
  const pesanGagalFaktur = await expectError("terbitkan faktur", () =>
    q("select public.terbitkan_faktur($1, $2, $3)", [
      fakturGagal.id,
      "PROBE-GAGAL",
      ACTOR.accounting,
    ]),
  );
  assert.match(pesanGagalFaktur, /tidak bisa diubah|tidak sah|transisi/i);

  const fakturTetap = (
    await q(
      "select status, sisa_piutang::text, jurnal_id from public.faktur where id=$1",
      [fakturGagal.id],
    )
  )[0];
  assert.equal(fakturTetap.status, "DRAFT");
  assert.equal(Number(fakturTetap.sisa_piutang), 0);
  assert.equal(fakturTetap.jurnal_id, null);
  assert.equal(
    (
      await q(
        "select count(*)::int as n from public.jurnal where sumber_tipe='FAKTUR' and sumber_id=$1",
        [fakturGagal.id],
      )
    )[0].n,
    0,
  );

  console.log("[PASS] gagal faktur: tidak ada jurnal atau status tersisa");

  // -----------------------------------------------------------------------
  // 5. Verifikasi pembayaran berhasil: alokasi FIFO dan jurnal kas.
  // -----------------------------------------------------------------------
  const openSebelum = await q(
    `select id, sisa_piutang::text
     from public.faktur
     where pelanggan_id = $1
       and status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')
       and sisa_piutang > 0`,
    [sumber.pelanggan_id],
  );
  const sisaSebelum = new Map(
    openSebelum.map((row) => [row.id, Number(row.sisa_piutang)]),
  );

  const bayar = await buatPembayaran(sumber, ACTOR.pengiriman, 500);
  const hasilBayar = (
    await q("select public.verifikasi_pembayaran($1, $2) as hasil", [
      bayar.id,
      ACTOR.accounting,
    ])
  )[0].hasil;
  assert.equal(hasilBayar.status, "TERVERIFIKASI");
  assert.equal(hasilBayar.alokasi.length, 1);

  const bayarSetelah = (
    await q("select status, jurnal_id from public.pembayaran where id=$1", [
      bayar.id,
    ])
  )[0];
  assert.equal(bayarSetelah.status, "TERVERIFIKASI");
  assert.ok(bayarSetelah.jurnal_id);

  const alokasi = await q(
    "select nominal::text, faktur_id from public.pembayaran_alokasi where pembayaran_id=$1",
    [bayar.id],
  );
  assert.ok(alokasi.length >= 1);
  assert.equal(
    alokasi.reduce((total, row) => total + Number(row.nominal), 0),
    500,
  );

  for (const row of alokasi) {
    const sisa = (
      await q("select sisa_piutang::text, status from public.faktur where id=$1", [
        row.faktur_id,
      ])
    )[0];
    assert.equal(
      Number(sisa.sisa_piutang),
      sisaSebelum.get(row.faktur_id) - Number(row.nominal),
    );
    assert.ok(["SEBAGIAN_LUNAS", "LUNAS"].includes(sisa.status));
  }

  const jurnalBayar = await q(
    `select count(d.id)::int as baris,
            sum(d.debit)::text as debit, sum(d.kredit)::text as kredit
     from public.jurnal j join public.detail_jurnal d on d.jurnal_id=j.id
     where j.sumber_tipe='PENERIMAAN' and j.sumber_id=$1
     group by j.id`,
    [bayar.id],
  );
  assert.equal(jurnalBayar.length, 1);
  assert.equal(jurnalBayar[0].baris, 2);
  assert.equal(Number(jurnalBayar[0].debit), Number(jurnalBayar[0].kredit));

  assert.equal(
    (
      await q("select diposting from public.dokumen where id=$1", [bayar.dok.id])
    )[0].diposting,
    true,
  );

  console.log("[PASS] verifikasi pembayaran: alokasi, piutang, dan jurnal atomik");

  // Regresi: pembatalan penerimaan saat ini mengembalikan status baris faktur
  // tanpa mengembalikan dokumen. Pembayaran ulang tidak boleh gagal karena
  // transisi dokumen ke status yang sama.
  const sisaSebelumUlang = (
    await q("select sisa_piutang::text from public.faktur where id=$1", [
      faktur.id,
    ])
  )[0];
  await q(
    "update public.faktur set tanggal_faktur='2020-01-01', status='DITERBITKAN' where id=$1",
    [faktur.id],
  );
  await q("update public.dokumen set status='SEBAGIAN_LUNAS' where id=$1", [
    faktur.dok.id,
  ]);

  const bayarUlang = await buatPembayaran(sumber, ACTOR.pengiriman, 100);
  const hasilUlang = (
    await q("select public.verifikasi_pembayaran($1, $2) as hasil", [
      bayarUlang.id,
      ACTOR.accounting,
    ])
  )[0].hasil;
  assert.equal(hasilUlang.status, "TERVERIFIKASI");

  const fakturUlang = (
    await q("select status, sisa_piutang::text from public.faktur where id=$1", [
      faktur.id,
    ])
  )[0];
  assert.equal(fakturUlang.status, "SEBAGIAN_LUNAS");
  assert.equal(
    Number(fakturUlang.sisa_piutang),
    Number(sisaSebelumUlang.sisa_piutang) - 100,
  );
  assert.equal(
    (
      await q("select status from public.dokumen where id=$1", [faktur.dok.id])
    )[0].status,
    "SEBAGIAN_LUNAS",
  );

  console.log("[PASS] pembayaran ulang setelah desync dokumen tidak gagal");

  // -----------------------------------------------------------------------
  // 6. Jalur gagal pembayaran: nominal melebihi tagihan terbuka.
  // -----------------------------------------------------------------------
  const pelangganKosong = (
    await q(`
      select p.id
      from public.pelanggan p
      where not exists (
        select 1 from public.faktur f
        where f.pelanggan_id=p.id
          and f.status in ('DITERBITKAN','SEBAGIAN_LUNAS')
          and f.sisa_piutang > 0
      )
      limit 1
    `)
  )[0];
  assert.ok(pelangganKosong, "pelanggan tanpa tagihan terbuka tidak ditemukan");

  const bayarGagal = await buatPembayaran(
    { pelanggan_id: pelangganKosong.id },
    ACTOR.pengiriman,
    999_999,
  );
  const pesanGagalBayar = await expectError("verifikasi pembayaran", () =>
    q("select public.verifikasi_pembayaran($1, $2)", [
      bayarGagal.id,
      ACTOR.accounting,
    ]),
  );
  assert.match(pesanGagalBayar, /melebihi|kelebihan/i);

  const bayarTetap = (
    await q("select status, jurnal_id from public.pembayaran where id=$1", [
      bayarGagal.id,
    ])
  )[0];
  assert.equal(bayarTetap.status, "DICATAT");
  assert.equal(bayarTetap.jurnal_id, null);
  assert.equal(
    (
      await q(
        "select count(*)::int as n from public.pembayaran_alokasi where pembayaran_id=$1",
        [bayarGagal.id],
      )
    )[0].n,
    0,
  );

  console.log("[PASS] gagal bayar: tidak ada alokasi, jurnal, atau status tersisa");

  // -----------------------------------------------------------------------
  // 6b. Jalur gagal pembayaran setelah alokasi: periode dikunci.
  // -----------------------------------------------------------------------
  const openSebelumKunci = await q(
    `select id, sisa_piutang::text
     from public.faktur
     where pelanggan_id = $1
       and status in ('DITERBITKAN', 'SEBAGIAN_LUNAS')
       and sisa_piutang > 0`,
    [sumber.pelanggan_id],
  );
  const bayarKunci = await buatPembayaran(sumber, ACTOR.pengiriman, 100);
  await q(
    "update public.periode_akuntansi set status='kunci' where tahun=2026 and bulan=12",
  );
  const pesanKunci = await expectError("verifikasi pembayaran terkunci", () =>
    q("select public.verifikasi_pembayaran($1, $2)", [
      bayarKunci.id,
      ACTOR.accounting,
    ]),
  );
  assert.match(pesanKunci, /ditutup|terkunci|kunci/i);
  await q(
    "update public.periode_akuntansi set status='buka' where tahun=2026 and bulan=12",
  );

  assert.equal(
    (
      await q(
        "select count(*)::int as n from public.pembayaran_alokasi where pembayaran_id=$1",
        [bayarKunci.id],
      )
    )[0].n,
    0,
  );
  assert.equal(
    (
      await q("select status from public.pembayaran where id=$1", [bayarKunci.id])
    )[0].status,
    "DICATAT",
  );
  for (const row of openSebelumKunci) {
    const sesudah = (
      await q("select sisa_piutang::text from public.faktur where id=$1", [row.id])
    )[0];
    assert.equal(Number(sesudah.sisa_piutang), Number(row.sisa_piutang));
  }

  console.log("[PASS] gagal bayar setelah alokasi: alokasi dan piutang rollback");

  // -----------------------------------------------------------------------
  // 7. Pemisahan tugas: pencatat tidak boleh memverifikasi sendiri.
  // -----------------------------------------------------------------------
  const bayarSendiri = await buatPembayaran(
    sumber,
    ACTOR.accounting,
    100,
  );
  const pesanPisah = await expectError("pemisahan tugas", () =>
    q("select public.verifikasi_pembayaran($1, $2)", [
      bayarSendiri.id,
      ACTOR.accounting,
    ]),
  );
  assert.match(pesanPisah, /tidak dapat memverifikasi penerimaannya sendiri/i);

  console.log("[PASS] pemisahan tugas ditolak di database");

  console.log("[dataset] verifikasi issue 03 lulus");
} finally {
  await client.query("rollback");
  await client.end();
}
