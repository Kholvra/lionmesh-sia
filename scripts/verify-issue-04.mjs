#!/usr/bin/env node
// ISSUE-04 — dokumen ditandai diposting saat jurnalnya terbit.
//
// Semua perubahan dijalankan dalam satu transaksi dan di-rollback. Yang
// dibuktikan: tautan jurnal->dokumen, flag diposting, detektor setengah
// posting, tutup bulan nyata, dan penolakan membatalkan dokumen terposting.

import assert from "node:assert/strict";

import { Client } from "pg";

import { ACTOR } from "./dataset/config.mjs";
import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-04 hanya boleh dijalankan terhadap database lokal.",
);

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

try {
  await client.query("begin");

  // 1. Seed: seluruh jurnal punya dokumen, kecuali saldo awal.
  const tanpaDokumen = await q(`
    select sumber_tipe, count(*)::int as jumlah
    from public.jurnal
    where dokumen_id is null
    group by sumber_tipe
  `);
  assert.equal(tanpaDokumen.length, 1);
  assert.equal(tanpaDokumen[0].sumber_tipe, "SALDO_AWAL");

  const salahFlag = await q(`
    select count(*)::int as jumlah
    from public.dokumen d
    where d.diposting <> exists (
      select 1 from public.jurnal j where j.dokumen_id = d.id
    )
  `);
  assert.equal(salahFlag[0].jumlah, 0);

  for (let bulan = 5; bulan <= 12; bulan += 1) {
    const setengah = await q(
      "select public.c010_hitung_setengah_posting(2026, $1)::int as jumlah",
      [bulan],
    );
    assert.equal(setengah[0].jumlah, 0, `bulan ${bulan} masih setengah posting`);
  }
  console.log("[PASS] seluruh bulan seed bersih dari dokumen setengah posting");

  // 2. Jurnal baru menautkan dokumen dan menyalakan diposting.
  const faktur = (
    await q(`
      select f.id, f.dokumen_id, d.versi, d.nomor
      from public.faktur f
      join public.dokumen d on d.id = f.dokumen_id
      where d.diposting
      order by f.tanggal_faktur desc
      limit 1
    `)
  )[0];
  assert.ok(faktur, "faktur terposting tidak ditemukan");

  await q("update public.dokumen set diposting=false, diposting_at=null where id=$1", [
    faktur.dokumen_id,
  ]);

  const jurnalBaru = (
    await q(
      `select public.post_journal(
         '2026-12-31'::timestamptz, 'FAKTUR', $1, $2, 'UJI_DIPOSTING',
         jsonb_build_array(
           jsonb_build_object('akun_peran','piutang_usaha','debit','1.00','kredit','0.00'),
           jsonb_build_object('akun_peran','penjualan','debit','0.00','kredit','1.00')
         ),
         'IDR', $3, null
       ) as hasil`,
      [faktur.id, faktur.nomor, ACTOR.accounting],
    )
  )[0].hasil;
  assert.ok(jurnalBaru.jurnal_id);

  const tautan = (
    await q("select dokumen_id from public.jurnal where id=$1", [
      jurnalBaru.jurnal_id,
    ])
  )[0];
  assert.equal(tautan.dokumen_id, faktur.dokumen_id);

  const dokBaru = (
    await q("select diposting, diposting_at from public.dokumen where id=$1", [
      faktur.dokumen_id,
    ])
  )[0];
  assert.equal(dokBaru.diposting, true);
  assert.ok(dokBaru.diposting_at);

  console.log("[PASS] jurnal baru menautkan dokumen dan menyalakan diposting");

  // 3. Hapus paksa jurnal: dokumen terdeteksi setengah posting.
  const hapus = (
    await q(`
      select j.id, j.dokumen_id, d.periode::text
      from public.jurnal j
      join public.dokumen d on d.id = j.dokumen_id
      where d.periode = '2026-06-01'
      limit 1
    `)
  )[0];
  assert.ok(hapus);

  await client.query("set local session_replication_role = replica");
  await q("delete from public.jurnal where id=$1", [hapus.id]);
  await client.query("set local session_replication_role = origin");

  const setengah = await q(`
    select nomor, tipe from public.c010_daftar_setengah_posting(2026, 6)
  `);
  assert.equal(setengah.length, 1);
  const dokHapus = (
    await q("select nomor from public.dokumen where id=$1", [hapus.dokumen_id])
  )[0];
  assert.equal(setengah[0].nomor, dokHapus.nomor);

  console.log("[PASS] jurnal yang dihapus paksa terdeteksi setengah posting");

  // 4. Dokumen terposting tidak bisa dibatalkan tanpa jurnal pembalik.
  const pesanBatal = await expectError("batalkan dokumen terposting", () =>
    q(
      "select public.pindah_status_dokumen($1, $2, 'DIBATALKAN', 'BATAL', $3, 'uji', false, null)",
      [faktur.dokumen_id, faktur.versi, ACTOR.accounting],
    ),
  );
  assert.match(pesanBatal, /sudah diposting/i);

  console.log("[PASS] dokumen terposting menolak pembatalan langsung");

  // 4a. Dengan jurnal pembalik, pembatalan diizinkan.
  const terbit = (
    await q(`
      select f.id as faktur_id, f.nomor, f.dokumen_id, d.versi,
             j.id as jurnal_id
      from public.faktur f
      join public.dokumen d on d.id = f.dokumen_id
      join public.jurnal j on j.dokumen_id = d.id
      where d.tipe = 'FP'
        and d.diposting
        and d.status = 'DITERBITKAN'
        and j.sumber_tipe = 'FAKTUR'
        and not exists (
          select 1 from public.jurnal r where r.jurnal_asal_id = j.id
        )
      order by f.tanggal_faktur desc
      limit 1
    `)
  )[0];
  assert.ok(terbit, "faktur terbit dengan jurnal tidak ditemukan");

  await q(
    `select public.reverse_journal($1, '2026-12-31'::timestamptz, $2, $3, 'BATAL_FAKTUR', $4)`,
    [terbit.jurnal_id, terbit.faktur_id, terbit.nomor, ACTOR.accounting],
  );

  const batal = (
    await q(
      "select public.pindah_status_dokumen($1, $2, 'DIBATALKAN', 'BATAL', $3, 'uji pembalik', false, null) as hasil",
      [terbit.dokumen_id, terbit.versi, ACTOR.accounting],
    )
  )[0].hasil;
  assert.ok(batal.dokumen);
  assert.equal(batal.dokumen.status, "DIBATALKAN");

  console.log("[PASS] jurnal pembalik membuka izin pembatalan dokumen");

  // 4b. Jurnal yang gagal tidak boleh menyalakan diposting.
  await q(
    "update public.dokumen set diposting=false, diposting_at=null where id=$1",
    [faktur.dokumen_id],
  );
  await q(
    "update public.periode_akuntansi set status='kunci' where tahun=2026 and bulan=12",
  );
  const pesanAtomik = await expectError("posting atomik", () =>
    q(
      `select public.post_journal(
         '2026-12-31'::timestamptz, 'FAKTUR', $1, $2, 'UJI_GAGAL',
         jsonb_build_array(
           jsonb_build_object('akun_peran','piutang_usaha','debit','1.00','kredit','0.00'),
           jsonb_build_object('akun_peran','penjualan','debit','0.00','kredit','1.00')
         ),
         'IDR', $3, null
       )`,
      [faktur.id, faktur.nomor, ACTOR.accounting],
    ),
  );
  assert.match(pesanAtomik, /ditutup|terkunci|kunci/i);
  await q(
    "update public.periode_akuntansi set status='buka' where tahun=2026 and bulan=12",
  );
  assert.equal(
    (
      await q("select diposting from public.dokumen where id=$1", [
        faktur.dokumen_id,
      ])
    )[0].diposting,
    false,
  );

  console.log("[PASS] jurnal gagal tidak menyalakan diposting");

  // 4c. Jurnal di luar periode dokumen tidak menandai dokumen posted dan
  //     tidak membuat periode dokumen dianggap setengah posting (D-68).
  await q(
    "update public.dokumen set diposting=true, diposting_at=coalesce(diposting_at, '2026-12-31'::timestamptz) where id=$1",
    [faktur.dokumen_id],
  );

  const dokLintas = (
    await q("select public.buat_dokumen('FP', $1, 1000, '2026-12-15') as hasil", [
      ACTOR.accounting,
    ])
  )[0].hasil.dokumen;
  const refer = (
    await q(
      "select id, pengiriman_id, pesanan_id, pelanggan_id from public.faktur where id <> $1 limit 1",
      [faktur.id],
    )
  )[0];
  await q(
    "update public.faktur set status='DIBATALKAN', alasan_batal='uji lintas' where id=$1",
    [refer.id],
  );

  const fakturLintas = (
    await q(
      `insert into public.faktur (
         dokumen_id, nomor, pengiriman_id, pesanan_id, pelanggan_id,
         tanggal_faktur, termin_hari, jatuh_tempo, dpp, tarif_ppn, ppn,
         total, sisa_piutang, status
       ) values ($1, $2, $3, $4, $5, '2026-12-15', 30, '2027-01-14',
                 1000, 0.11, 110, 1110, 0, 'DRAFT')
       returning id`,
      [
        dokLintas.id,
        dokLintas.nomor,
        refer.pengiriman_id,
        refer.pesanan_id,
        refer.pelanggan_id,
      ],
    )
  )[0];

  await q(
    `select public.post_journal(
       '2027-01-05'::timestamptz, 'FAKTUR', $1, $2, 'UJI_LINTAS',
       jsonb_build_array(
         jsonb_build_object('akun_peran','piutang_usaha','debit','1110.00','kredit','0.00'),
         jsonb_build_object('akun_peran','penjualan','debit','0.00','kredit','1000.00'),
         jsonb_build_object('akun_peran','ppn_keluaran','debit','0.00','kredit','110.00')
       ),
       'IDR', $3, null
     )`,
    [fakturLintas.id, dokLintas.nomor, ACTOR.accounting],
  );

  const lintas = (
    await q("select diposting from public.dokumen where id=$1", [dokLintas.id])
  )[0];
  assert.equal(lintas.diposting, false);

  const desember = await q(
    "select public.c010_hitung_setengah_posting(2026, 12)::int as jumlah",
  );
  assert.equal(desember[0].jumlah, 0);

  console.log("[PASS] jurnal lintas bulan tidak menandai/mengunci periode dokumen");

  // 4d. Jurnal pada tanggal terakhir bulan tetap masuk periode dokumen.
  await q(
    `select public.post_journal(
       '2026-12-31 10:00:00+07'::timestamptz, 'FAKTUR', $1, $2, 'UJI_AKHIR_BULAN',
       jsonb_build_array(
         jsonb_build_object('akun_peran','piutang_usaha','debit','1110.00','kredit','0.00'),
         jsonb_build_object('akun_peran','penjualan','debit','0.00','kredit','1000.00'),
         jsonb_build_object('akun_peran','ppn_keluaran','debit','0.00','kredit','110.00')
       ),
       'IDR', $3, null
     )`,
    [fakturLintas.id, dokLintas.nomor, ACTOR.accounting],
  );

  assert.equal(
    (
      await q("select diposting from public.dokumen where id=$1", [dokLintas.id])
    )[0].diposting,
    true,
  );
  assert.equal(
    (
      await q(
        "select public.c010_hitung_setengah_posting(2026, 12)::int as jumlah",
      )
    )[0].jumlah,
    0,
  );

  console.log("[PASS] jurnal 31 Desember tetap masuk periode Desember");

  // 5. Tutup bulan nyata setelah seluruh jurnal tertaut. November dibuka
  //    kembali agar fungsi tutup periode benar-benar dijalankan.
  await q(
    "update public.periode_akuntansi set status='buka' where tahun=2026 and bulan=11",
  );

  const hasil = (
    await q("select public.tutup_periode(2026, 11, $1) as hasil", [
      ACTOR.accounting,
    ])
  )[0].hasil;
  assert.equal(hasil.status, "kunci");

  const november = (
    await q(
      "select status from public.periode_akuntansi where tahun=2026 and bulan=11",
    )
  )[0];
  assert.equal(november.status, "kunci");

  console.log("[PASS] tutup periode November berhasil");

  console.log("[dataset] verifikasi issue 04 lulus");
} finally {
  await client.query("rollback");
  await client.end();
}
