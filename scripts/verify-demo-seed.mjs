#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';

validasiLokal(DB_URL, 'Pemeriksaan demo hanya untuk database lokal.');
const db = new Client({ connectionString: DB_URL });
const checks = [
  ['enam rantai pengiriman demo tersedia', `
    select greatest(0, 6 - count(distinct c.kode_pelanggan))::int n
    from public.pengiriman p join public.pesanan s on s.id = p.pesanan_id
    join public.pelanggan c on c.id = s.pelanggan_id
    where c.kode_pelanggan ~ '^DEMO(2025-[ABC]|2026-[DEF])-PLG$'`],
  ['pengiriman demo memiliki status sesuai dokumen dan faktur', `
    select count(*)::int n from public.pengiriman p
    join public.pesanan s on s.id = p.pesanan_id
    join public.pelanggan c on c.id = s.pelanggan_id
    join public.dokumen d on d.id = p.dokumen_id
    where c.kode_pelanggan ~ '^DEMO(2025-[ABC]|2026-[DEF])-PLG$'
      and (p.status <> d.status or (exists (select 1 from public.faktur f
        where f.pengiriman_id = p.id and f.status <> 'DRAFT')
        and p.status not in ('DIKIRIM', 'DITERIMA')))`],
  ['saldo stok demo sesuai mutasi', `
    select count(*)::int n from (
      select s.produk_id, s.gudang_id from public.saldo_stok s
      join public.produk p on p.id = s.produk_id
      join public.mutasi_stok m on m.produk_id = s.produk_id and m.gudang_id = s.gudang_id
      where p.kode like 'DEMO%' or p.kode like 'SIAP-DEMO%'
      group by s.produk_id, s.gudang_id, s.qty, s.nilai
      having s.qty <> sum(m.qty)
        or s.nilai <> sum(case when m.qty > 0 then m.nilai else -m.nilai end)
    ) mismatch`],
  ['seluruh jurnal seimbang', `
    select count(*)::int n from (
      select j.id from public.jurnal j left join public.detail_jurnal d on d.jurnal_id = j.id
      group by j.id having coalesce(sum(d.debit), 0) <> coalesce(sum(d.kredit), 0)
    ) mismatch`],
  ['setiap status dokumen yang dapat dicapai terwakili', `
    with expected as (
      select j.tipe, j.status
      from public.jenis_dokumen_status j
      where j.status = (
          select k.status_awal from public.jenis_dokumen k where k.tipe = j.tipe
        )
        or exists (
          select 1 from public.transisi_dokumen_sah t
          where t.dari_status = j.status or t.ke_status = j.status
        )
    ), actual as (
      select distinct tipe, status from public.dokumen
    )
    select count(*)::int n
    from expected e
    where not exists (
      select 1 from actual a where a.tipe = e.tipe and a.status = e.status
    )`],
  ['setiap dokumen memiliki riwayat status', `
    select count(*)::int n from public.dokumen d
    where not exists (
      select 1 from public.riwayat_status r where r.dokumen_id = d.id
    )`],
  ['status pesanan selaras dengan dokumen', `
    select count(*)::int n from public.pesanan s
    join public.dokumen d on d.id = s.dokumen_id
    where s.status <> d.status`],
  ['status pengiriman selaras dengan dokumen', `
    select count(*)::int n from public.pengiriman p
    join public.dokumen d on d.id = p.dokumen_id
    where p.status <> d.status`],
  ['status faktur selaras dengan dokumen', `
    select count(*)::int n from public.faktur f
    join public.dokumen d on d.id = f.dokumen_id
    where f.status <> d.status`],
  ['status retur penjualan selaras dengan dokumen', `
    select count(*)::int n from public.retur_penjualan r
    join public.dokumen d on d.id = r.dokumen_id
    where r.status <> d.status`],
  ['status penerimaan pembayaran selaras dengan dokumen', `
    select count(*)::int n from public.pembayaran p
    join public.dokumen d on d.id = p.dokumen_id
    where p.status <> d.status`],
];
try {
  await db.connect();
  for (const [label, sql] of checks) {
    const { rows } = await db.query(sql);
    const mismatches = rows[0].n;
    process.stdout.write(`${mismatches === 0 ? '[OK]' : '[GAGAL]'} ${label}: ${mismatches} ketidaksesuaian\n`);
    if (mismatches !== 0) process.exitCode = 1;
  }
  const unreachable = await db.query(`
    select j.tipe, j.status
    from public.jenis_dokumen_status j
    where j.status <> (select k.status_awal from public.jenis_dokumen k where k.tipe = j.tipe)
      and not exists (
        select 1 from public.transisi_dokumen_sah t where t.ke_status = j.status
      )
    order by j.tipe, j.status`);
  const daftar = unreachable.rows.map((row) => `${row.tipe}:${row.status}`).join(", ");
  process.stdout.write(
    `[INFO] status terdaftar tanpa transisi masuk: ${daftar || "tidak ada"}\n`,
  );
} catch (error) {
  process.stderr.write(`[demo:check] ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end();
}
