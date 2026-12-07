#!/usr/bin/env node
// Issue 01 — tarif PPN dari satu skema.
//
// Membuktikan tiga hal pada database lokal:
// 1. Fungsi `tarif_ppn_untuk` mengembalikan versi tarif yang berlaku per tanggal.
// 2. Helper core mengubah persen menjadi pecahan dan mengembalikan null bila
//    tarif belum ada (bukan tarif cadangan).
// 3. Header faktur seed sama dengan penjumlahan barisnya dan tarif tersimpan
//    cocok dengan tarif yang berlaku pada tanggal faktur.
//
// Semua perubahan dibuat dalam satu transaksi dan di-rollback.

import assert from "node:assert/strict";

import { Client } from "pg";

import { DB_URL } from "./lib/db-url.mjs";
import { validasiLokal } from "./lib/local-host.mjs";
import { pasangPemuatTs } from "./lib/ts-loader.mjs";

validasiLokal(
  DB_URL,
  "verify-issue-01 hanya boleh dijalankan terhadap database lokal.",
);

pasangPemuatTs();
const { getTarifPpnUntukTanggal } = await import(
  "../src/core/pajak/queries.ts"
);

const client = new Client({ connectionString: DB_URL });
await client.connect();

function clientDenganRpc() {
  return {
    rpc: async (nama, args) => {
      try {
        const hasil = await client.query(
          `select public.${nama}($1::date) as nilai`,
          [args.p_tanggal],
        );
        return { data: hasil.rows[0]?.nilai ?? null, error: null };
      } catch (error) {
        return { data: null, error: { message: String(error) } };
      }
    },
  };
}

try {
  await client.query("begin");

  const awal = await client.query(
    "select public.tarif_ppn_untuk('2026-06-15') as nilai",
  );
  assert.equal(Number(awal.rows[0].nilai), 11);

  const headerVsBaris = await client.query(`
    select count(*)::int as jumlah
    from public.faktur f
    join (
      select faktur_id, sum(dpp) as dpp, sum(ppn) as ppn, sum(total) as total
      from public.faktur_item
      group by faktur_id
    ) i on i.faktur_id = f.id
    where f.dpp <> i.dpp or f.ppn <> i.ppn or f.total <> i.total
  `);
  assert.equal(headerVsBaris.rows[0].jumlah, 0);

  const tarifTersimpan = await client.query(`
    select count(*)::int as jumlah
    from public.faktur f
    where f.tarif_ppn <> (public.tarif_ppn_untuk(f.tanggal_faktur) / 100.0)
  `);
  assert.equal(tarifTersimpan.rows[0].jumlah, 0);

  const ppnHeader = await client.query(`
    select count(*)::int as jumlah
    from public.faktur f
    where abs(f.ppn - round(f.dpp * f.tarif_ppn, 2)) > 0.5
  `);
  assert.equal(ppnHeader.rows[0].jumlah, 0);

  const ppnBaris = await client.query(`
    select count(*)::int as jumlah
    from public.faktur_item i
    join public.faktur f on f.id = i.faktur_id
    where abs(i.ppn - round(i.dpp * f.tarif_ppn, 2)) > 0.5
  `);
  assert.equal(ppnBaris.rows[0].jumlah, 0);

  const juniSebelum = await client.query(`
    select id, tarif_ppn::text, total::text
    from public.faktur
    where tanggal_faktur >= '2026-06-01' and tanggal_faktur < '2026-07-01'
    order by tanggal_faktur
    limit 1
  `);
  assert.equal(juniSebelum.rows.length, 1);

  await client.query(`
    insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif)
    values ('PPN', 12, '2026-07-01', true)
    on conflict (berlaku_mulai) do update set ppn_persen = excluded.ppn_persen
  `);

  const juniSesudah = await client.query(
    "select tarif_ppn::text, total::text from public.faktur where id = $1",
    [juniSebelum.rows[0].id],
  );
  assert.equal(juniSesudah.rows[0].tarif_ppn, juniSebelum.rows[0].tarif_ppn);
  assert.equal(juniSesudah.rows[0].total, juniSebelum.rows[0].total);

  const juni = await getTarifPpnUntukTanggal(clientDenganRpc(), "2026-06-15");
  const agustus = await getTarifPpnUntukTanggal(clientDenganRpc(), "2026-08-15");
  const sebelumAda = await getTarifPpnUntukTanggal(
    clientDenganRpc(),
    "2020-01-01",
  );

  assert.deepEqual(juni, { ok: true, data: 0.11 });
  assert.deepEqual(agustus, { ok: true, data: 0.12 });
  assert.deepEqual(sebelumAda, { ok: true, data: null });

  console.log("[PASS] tarif 15 Jun 2026 = 0,11 dan 15 Agu 2026 = 0,12");
  console.log("[PASS] tanggal tanpa tarif = null, bukan tarif cadangan");
  console.log("[PASS] header faktur = penjumlahan baris untuk seluruh faktur seed");
  console.log("[PASS] PPN header dan baris = DPP x tarif tersimpan (toleransi 0,5 rupiah dari seed)");
  console.log("[PASS] tarif tersimpan cocok dengan tarif tanggal dokumen");
  console.log("[PASS] tarif baru tidak mengubah faktur lama");
  console.log("[dataset] verifikasi issue 01 lulus");
} finally {
  await client.query("rollback");
  await client.end();
}
