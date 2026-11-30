#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { demoStorage } from './lib/demo-storage.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const finance='f0080000-0000-4000-8100-000000000008';
const accounting='f0080000-0000-4000-8100-000000000007';
const path='siap-demo/pemasok-e.png';
const failure='SIAP DEMO: rekening tujuan tidak aktif';
const dry=process.argv.includes('--dry-run');
let storage,uploaded=false,committing=false;
try {
 await db.connect(); await db.query('begin'); await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-supplier-transfers-v1'))");
 const exists=await db.query('select count(*)::int n from public.pembayaran_pemasok where bukti_transfer_path=$1 or alasan_gagal=$2',[path,failure]);
 if(exists.rows[0].n) throw new Error('Transfer pemasok demo sudah ada.');
 const invoice=(await db.query("select i.dokumen_id,i.pemasok_id,d.status,public.invoice_pemasok_sisa(i.dokumen_id) sisa from public.invoice_pemasok i join public.dokumen d on d.id=i.dokumen_id where i.nomor_invoice='SIAP-DEMO-INV-2'")).rows[0];
 if(!invoice||invoice.status!=='TERCATAT'||Number(invoice.sisa)<1500000) throw new Error('Invoice pemasok demo belum tersedia atau sudah berubah.');
 const bank=(await db.query('select id from public.rekening_bank where aktif order by id limit 1')).rows[0];
 if(!bank) throw new Error('Rekening bank aktif tidak tersedia.');
 for(const [index,nominal] of [1000000,500000].entries()){
  const payment=(await db.query("select public.catat_pembayaran_pemasok($1,$2,$3,'2026-11-29',$4) result",[invoice.pemasok_id,bank.id,nominal,finance])).rows[0].result;
  const id=payment.pembayaran_id;
  await db.query('select public.verifikasi_pembayaran_pemasok($1,$2)',[id,accounting]);
  const version=(await db.query('select versi from public.dokumen where id=$1',[id])).rows[0].versi;
  await db.query('select public.catat_hasil_transfer_pemasok($1,$2,$3,$4,$5,$6)',[id,version,index===0,index===0?path:null,index===1?failure:null,finance]);
 }
 const journal=(await db.query(`select count(*)::int n from public.jurnal j join public.detail_jurnal l on l.jurnal_id=j.id group by j.id having sum(l.debit)<>sum(l.kredit)`)).rowCount;
 if(journal) throw new Error('Ada jurnal yang tidak seimbang.');
 if(!dry){storage=demoStorage('bukti-transfer');const result=await storage.upload(path,await readFile('scripts/demo-fixtures/bukti-transfer-demo.png'),{contentType:'image/png',upsert:false});if(result.error) throw new Error(`Unggah bukti gagal: ${result.error.message}`);uploaded=true;}
 if(dry) await db.query('rollback'); else {committing=true;await db.query('commit');committing=false;}
 process.stdout.write(`[seed:supplier-payments] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 1 transfer berhasil dan 1 gagal.\n`);
} catch(error){await db.query('rollback').catch(()=>{});if(!committing&&storage&&uploaded){const removed=await storage.remove([path]);if(removed.error)process.stderr.write(`[seed:supplier-payments] Pembersihan bukti gagal: ${removed.error.message}\n`);}process.stderr.write(`[seed:supplier-payments] ${committing?'Hasil commit tidak pasti; periksa DB dan bukti':'Gagal'}: ${error.message}\n`);process.exitCode=1;}
finally {if(storage)storage.close();await db.end();}
