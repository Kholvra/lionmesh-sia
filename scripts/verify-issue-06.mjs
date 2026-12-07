#!/usr/bin/env node
// ISSUE-06 — tutup tahun menutup 603 dan 703 dari konfigurasi peran.
//
// Membuat tahun buku sintetis 2030 dengan saldo di 601, 602, 603, 701, 703,
// lalu menjalankan tutup_buku_tahunan() di dalam transaksi dan rollback.

import assert from "node:assert/strict";

import { Client } from "pg";

import { ACTOR } from "./dataset/config.mjs";
import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-06 hanya boleh dijalankan terhadap database lokal.",
);

const client = new Client({ connectionString: DB_URL });
await client.connect();
const q = async (sql, params = []) => (await client.query(sql, params)).rows;

try {
  await client.query("begin");

  const konfigurasi = await q(
    "select peran from public.akun_penutup order by peran",
  );
  assert.equal(konfigurasi.length, 7);
  const peran = konfigurasi.map((row) => row.peran);
  assert.ok(peran.includes("selisih_pembulatan"));
  assert.ok(peran.includes("kerugian_produksi_abnormal"));

  const tanpaAkun = await q(`
    select p.peran
    from public.akun_penutup p
    left join public.akun a on a.peran = p.peran
    where a.id is null
  `);
  assert.equal(tanpaAkun.length, 0, "peran penutup tanpa akun COA");

  const akun = await q(
    "select nomor, peran from public.akun where peran in ('selisih_pembulatan','kerugian_produksi_abnormal') order by nomor",
  );
  assert.deepEqual(
    akun.map((row) => [row.nomor, row.peran]),
    [
      ["603", "selisih_pembulatan"],
      ["703", "kerugian_produksi_abnormal"],
    ],
  );

  console.log("[PASS] konfigurasi akun nominal memuat 603 dan 703");

  await q(`
    insert into public.periode_akuntansi (tahun, bulan, status)
    select 2030, b, case when b = 12 then 'buka' else 'kunci' end
    from generate_series(1, 12) as b
    on conflict (tahun, bulan) do update set status = excluded.status
  `);

  await q(
    `select public.post_journal(
       '2030-12-15 09:00:00+07'::timestamptz,
       'SALDO_AWAL', gen_random_uuid(), 'UJI-C010-2030', 'SALDO_UJI',
       jsonb_build_array(
         jsonb_build_object('akun_peran','tenaga_kerja_langsung','debit','100.00','kredit','0.00'),
         jsonb_build_object('akun_peran','overhead_pabrik','debit','50.00','kredit','0.00'),
         jsonb_build_object('akun_peran','selisih_pembulatan','debit','10.00','kredit','0.00'),
         jsonb_build_object('akun_peran','beban_gaji_admin','debit','20.00','kredit','0.00'),
         jsonb_build_object('akun_peran','kerugian_produksi_abnormal','debit','30.00','kredit','0.00'),
         jsonb_build_object('akun_peran','kas_bank','debit','0.00','kredit','210.00')
       ),
       'IDR', $1, null
     )`,
    [ACTOR.accounting],
  );

  const sebelum = await q(`
    select coalesce(sum(d.debit - d.kredit), 0)::text as neto
    from public.detail_jurnal d
    join public.jurnal j on j.id = d.jurnal_id
    join public.akun a on a.id = d.akun_id
    join public.akun_penutup p on p.peran = a.peran
    where j.tanggal >= '2030-01-01'::timestamptz
      and j.tanggal < '2031-01-01'::timestamptz
  `);
  assert.equal(Number(sebelum[0].neto), 210);

  const hasil = (
    await q("select public.tutup_buku_tahunan(2030, $1) as hasil", [
      ACTOR.accounting,
    ])
  )[0].hasil;
  assert.equal(hasil.status, "ditutup");
  assert.ok(hasil.jurnal_id);

  const sesudah = await q(`
    select a.peran, sum(d.debit - d.kredit)::text as neto
    from public.detail_jurnal d
    join public.jurnal j on j.id = d.jurnal_id
    join public.akun a on a.id = d.akun_id
    join public.akun_penutup p on p.peran = a.peran
    where j.tanggal >= '2030-01-01'::timestamptz
      and j.tanggal < '2031-01-01'::timestamptz
    group by a.peran
    order by a.peran
  `);
  for (const row of sesudah) {
    assert.equal(Number(row.neto), 0, `${row.peran} masih bersaldo`);
  }

  const penutup = await q(
    `select a.peran, sum(d.debit)::text as debit, sum(d.kredit)::text as kredit
     from public.detail_jurnal d
     join public.akun a on a.id = d.akun_id
     where d.jurnal_id = $1
     group by a.peran
     order by a.peran`,
    [hasil.jurnal_id],
  );
  const peranPenutup = penutup.map((row) => row.peran);
  assert.ok(peranPenutup.includes("selisih_pembulatan"));
  assert.ok(peranPenutup.includes("kerugian_produksi_abnormal"));
  const laba = penutup.find((row) => row.peran === "laba_ditahan");
  assert.equal(Number(laba.debit), 210);
  assert.equal(Number(laba.kredit), 0);

  const tahun = (
    await q("select status from public.tahun_buku where tahun=2030")
  )[0];
  assert.equal(tahun.status, "ditutup");

  const desember = (
    await q(
      "select status from public.periode_akuntansi where tahun=2030 and bulan=12",
    )
  )[0];
  assert.equal(desember.status, "kunci");

  console.log("[PASS] jurnal penutup memuat 603 dan 703");
  console.log("[PASS] seluruh akun nominal bersaldo nol setelah tutup tahun");
  console.log("[PASS] laba ditahan = penjumlahan manual akun nominal");
  console.log("[dataset] verifikasi issue 06 lulus");
} finally {
  await client.query("rollback");
  await client.end();
}
