#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const a={warehouse:'f0080000-0000-4000-8100-000000000003',purchase:'f0080000-0000-4000-8100-000000000004',qc:'f0080000-0000-4000-8100-000000000005',accounting:'f0080000-0000-4000-8100-000000000007',management:'f0080000-0000-4000-8100-000000000009'};
const warehouse='f0080000-0000-4000-8000-000000000002',unit='f0080000-0000-4000-8000-000000000001';
const dry=process.argv.includes('--dry-run');
async function rpc(name,args){const result=await db.query(`select public.${name}(${args.map((_,i)=>`$${i+1}`).join(',')}) result`,args.map(x=>Array.isArray(x)?JSON.stringify(x):x));return result.rows[0].result;}
async function version(id){return (await db.query('select versi from public.dokumen where id=$1',[id])).rows[0].versi;}
try {
 await db.connect(); await db.query('begin'); await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-returns-v1'))");
 if((await db.query("select 1 from public.produk where kode='SIAP-DEMO-BAHAN-QC'")).rowCount)throw new Error('Retur demo sudah ada.');
 const product=(await db.query("insert into public.produk (kode,nama,tipe,satuan_dasar_id,created_by,updated_by) values ('SIAP-DEMO-BAHAN-QC','Kawat baja contoh QC','bahan',$1,$2,$2) returning id",[unit,a.purchase])).rows[0].id;
 const supplier=(await db.query("insert into public.pemasok (nama,termin_hari,created_by,updated_by) values ('PT Baja Nusantara Demo',30,$1,$1) returning id",[a.purchase])).rows[0].id;
 const pr=(await rpc('ajukan_pr',[a.warehouse,warehouse,'2026-12-10',[{produk_id:product,satuan_id:unit,qty:'10'}],'Pengadaan bahan untuk pesanan November'])).permintaan_id;
 await rpc('periksa_pr',[pr,await version(pr),a.purchase]);
 await rpc('setujui_dokumen',[pr,await version(pr),a.management]);
 const item=(await db.query('select id from public.permintaan_pembelian_item where permintaan_id=$1',[pr])).rows[0].id;
 await rpc('simpan_penawaran_harga',[pr,item,supplier,10000,'2026-11-25',a.purchase]);
 await rpc('tetapkan_pemasok_pr_dengan_alasan',[pr,await version(pr),supplier,null,a.purchase]);
 const po=(await rpc('terbitkan_po',[pr,await version(pr),[{item_id:item,qty:'10'}],'2026-11-26',a.purchase])).po_id;
 const poItem=(await db.query('select id from public.po_item where po_id=$1',[po])).rows[0].id;
 const receipt=(await rpc('catat_penerimaan',[po,await version(po),warehouse,'PENUH',[{po_item_id:poItem,qty_diterima:'10'}],'2026-11-27',a.warehouse])).penerimaan_id;
 const receiptItem=(await db.query('select id from public.penerimaan_item where penerimaan_id=$1',[receipt])).rows[0].id;
 const qc=await rpc('catat_qc_penerimaan',[receipt,await version(receipt),[{penerimaan_item_id:receiptItem,qty_lulus:'0'}],'2026-11-27 08:00:00+00',a.qc]);
 if(qc.status!=='QC_GAGAL'||qc.jurnal_id!==null)throw new Error('QC gagal harus tanpa jurnal.');
 await rpc('catat_lokasi_pemisahan',[receiptItem,'Area karantina bahan',a.warehouse]);
 for(const decision of ['menunggu','ditolak','disetujui']){
  const retur=await rpc('ajukan_retur_pemasok',[receipt,[{penerimaan_item_id:receiptItem,qty:'3'}],`Permukaan kawat rusak (${decision})`,a.purchase]);
  if(decision!=='menunggu')await rpc('putuskan_retur_pemasok',[retur.retur_id,await version(retur.retur_id),decision==='disetujui',decision==='ditolak'?'Bukti kerusakan perlu dilengkapi':null,a.accounting]);
 }
 await db.query(dry?'rollback':'commit');
 process.stdout.write(`[seed:returns] ${dry?'Simulasi dibatalkan':'Tersimpan'}: penerimaan gagal QC dan retur menunggu, ditolak, disetujui.\n`);
} catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:returns] Gagal: ${error.message}\n`);process.exitCode=1;} finally {await db.end();}
