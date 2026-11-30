#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
import { demoStorage } from './lib/demo-storage.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const actors={finance:'f0080000-0000-4000-8100-000000000008',hr:'f0080000-0000-4000-8100-000000000011'};
const dry=process.argv.includes('--dry-run');
const paths=['siap-demo/2026-06-batch.png','siap-demo/2026-08-batch.png'];
let storage; let uploaded=[]; let committing=false;
async function asActor(actor,fn){
 const session=randomUUID();
 await db.query('insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())',[session,actor]);
 await db.query("select set_config('request.jwt.claims',$1,true),set_config('request.jwt.claim.sub',$2,true),set_config('request.jwt.claim.role','authenticated',true)",[JSON.stringify({sub:actor,session_id:session,role:'authenticated'}),actor]);
 await db.query('set local role authenticated'); const result=await fn(); await db.query('reset role');
 await db.query("select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','',true)");
 await db.query('delete from auth.sessions where id=$1',[session]); return result;
}
async function batch(kode,path,partial){
 const period=(await db.query("select p.id,p.dokumen_id,d.status from public.periode_gaji p join public.dokumen d on d.id=p.dokumen_id where p.kode=$1",[kode])).rows[0];
 if(!period||period.status!=='DISETUJUI') throw new Error(`Payroll ${kode} belum siap dibayar atau sudah berubah.`);
 const people=(await db.query('select b.karyawan_id,b.nama from public.baris_gaji b join public.draft_payroll p on p.id=b.draft_payroll_id where p.periode_gaji_id=$1 order by b.nik',[period.id])).rows;
 if(!people.length) throw new Error(`Draft ${kode} kosong.`);
 const results=people.map((p,i)=>({karyawan_id:p.karyawan_id,status:partial&&i>=people.length-2?'GAGAL_TRANSFER':'DIBAYAR',referensi:`DEMO-${kode}-${String(i+1).padStart(2,'0')}`}));
 const batchId=await asActor(actors.finance,async()=> (await db.query("select public.kirim_batch_gaji($1,$2,'bukti-transfer-demo.png','image/png',$3,$4::jsonb) id",[period.id,path,(await readFile('scripts/demo-fixtures/bukti-transfer-demo.png')).length,JSON.stringify(results)])).rows[0].id);
 const transfers=(await db.query(`select x.id,x.referensi,t.nominal,t.karyawan_id from public.percobaan_transfer_gaji x join public.transfer_gaji t on t.id=x.transfer_gaji_id where x.batch_id=$1 and x.status='DIBAYAR'`,[batchId])).rows;
 for(const row of transfers) {
  const lines=[{akun_peran:'utang_gaji',debit:String(row.nominal),kredit:'0'},{akun_peran:'kas_bank',debit:'0',kredit:String(row.nominal)}];
  await db.query("select public.post_journal(now(),'PEMBAYARAN_GAJI',$1,$2,'BAYAR_GAJI',$3::jsonb,'IDR',$4,null)",[row.id,row.referensi,JSON.stringify(lines),actors.finance]);
 }
 await asActor(actors.hr,async()=>{for(const row of transfers) await db.query('select public.cetak_slip_gaji($1,$2)',[period.id,row.karyawan_id]);});
 if(!partial){
  const doc=(await db.query('select status,versi from public.dokumen where id=$1',[period.dokumen_id])).rows[0];
  if(doc.status!=='DIBAYAR') throw new Error(`Status ${kode}: ${doc.status}`);
  await db.query("select public.pindah_status_dokumen($1,$2,'DIPOSTING','POSTING',$3,'Jurnal akrual dan seluruh jurnal pembayaran sudah dibuat')",[period.dokumen_id,doc.versi,actors.finance]);
 }
 return {periode:kode,dibayar:transfers.length,gagal:people.length-transfers.length};
}
try {
 await db.connect(); await db.query('begin'); await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-payments-v1'))");
 const exists=await db.query("select count(*)::int n from public.batch_transfer_gaji where bukti_path like 'siap-demo/%'");
 if(exists.rows[0].n) throw new Error('Batch demo sudah ada.');
 const data=[await batch('2026-06',paths[0],false),await batch('2026-08',paths[1],true)];
 if(!dry){
  storage=demoStorage('bukti-transfer-gaji');
  const proof=await readFile('scripts/demo-fixtures/bukti-transfer-demo.png');
  for(const path of paths){const result=await storage.upload(path,proof,{contentType:'image/png',upsert:false});if(result.error) throw new Error(`Unggah bukti demo gagal: ${result.error.message}`);uploaded.push(path);}
 }
 if(dry) await db.query('rollback'); else {committing=true; await db.query('commit'); committing=false;}
 process.stdout.write(`[seed:payments] ${dry?'Simulasi dibatalkan':'Tersimpan'}: ${JSON.stringify(data)}\n`);
} catch(error) {
 await db.query('rollback').catch(()=>{});
 if(!committing&&storage&&uploaded.length){const removed=await storage.remove(uploaded);if(removed.error) process.stderr.write(`[seed:payments] Pembersihan bukti gagal: ${removed.error.message}\n`);}
 process.stderr.write(`[seed:payments] ${committing?'Hasil commit tidak pasti; periksa DB dan bukti sebelum mencoba lagi':'Gagal'}: ${error.message}\n`);process.exitCode=1;
} finally {if(storage) storage.close(); await db.end();}
