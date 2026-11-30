#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const sales='f0080000-0000-4000-8100-000000000001';
const accounting='f0080000-0000-4000-8100-000000000007';
const dry=process.argv.includes('--dry-run');
try {
 await db.connect();await db.query('begin');await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-sales-returns-v1'))");
 if((await db.query("select 1 from public.retur_penjualan where alasan like 'SIAP DEMO: pemeriksaan keluhan pelanggan %'")).rowCount) throw new Error('Retur penjualan demo sudah ada.');
 const invoices=(await db.query(`select f.id,f.pelanggan_id,f.status,fi.id item_id,fi.produk_id,fi.harga_satuan,fi.diskon_persen,gi.gudang_id,p.kode_pelanggan
   from public.faktur f join public.pelanggan p on p.id=f.pelanggan_id join public.faktur_item fi on fi.faktur_id=f.id join public.pengiriman_item gi on gi.id=fi.pengiriman_item_id
   where p.kode_pelanggan in ('DEMO2026-D-PLG','DEMO2026-E-PLG','DEMO2026-F-PLG') order by p.kode_pelanggan`)).rows;
 if(invoices.length!==3) throw new Error('Tiga faktur dan baris pengiriman demo harus tersedia.');
 for(const [index,f] of invoices.entries()){
  const doc=(await db.query("select public.buat_dokumen('RJ',$1,null,'2026-11-29') result",[sales])).rows[0].result.dokumen;
  const header=(await db.query("insert into public.retur_penjualan (dokumen_id,nomor,faktur_id,pelanggan_id,tanggal,alasan,status,created_by,updated_by) values ($1,$2,$3,$4,'2026-11-29',$5,'DIAJUKAN',$6,$6) returning id",[doc.id,doc.nomor,f.id,f.pelanggan_id,`SIAP DEMO: pemeriksaan keluhan pelanggan ${index+1}`,sales])).rows[0];
  await db.query('insert into public.retur_penjualan_item (retur_id,faktur_item_id,produk_id,gudang_id,qty_retur,harga_satuan,diskon_persen) values ($1,$2,$3,$4,5,$5,$6)',[header.id,f.item_id,f.produk_id,f.gudang_id,f.harga_satuan,f.diskon_persen]);
  if(index===0){await db.query("select public.pindah_status_dokumen($1,$2,'DITOLAK','TOLAK',$3,'Foto barang belum sesuai dengan pengiriman')",[doc.id,doc.versi,accounting]);await db.query("update public.retur_penjualan set status='DITOLAK',ditolak_oleh=$2,ditolak_at=now(),alasan_tolak='Foto barang belum sesuai dengan pengiriman',updated_by=$2 where id=$1",[header.id,accounting]);}
  if(index===1){await db.query("select public.pindah_status_dokumen($1,$2,'DISETUJUI','SETUJUI',$3,'Disetujui Accounting')",[doc.id,doc.versi,accounting]);await db.query("update public.retur_penjualan set status='DISETUJUI',disetujui_oleh=$2,disetujui_at=now(),updated_by=$2 where id=$1",[header.id,accounting]);}
 }
 await db.query(dry?'rollback':'commit');process.stdout.write(`[seed:sales-returns] ${dry?'Simulasi dibatalkan':'Tersimpan'}: retur ditolak, disetujui, dan menunggu persetujuan.\n`);
}catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:sales-returns] Gagal: ${error.message}\n`);process.exitCode=1;}finally{await db.end();}
