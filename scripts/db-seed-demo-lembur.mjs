#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const hr='f0080000-0000-4000-8100-000000000011';
const dry=process.argv.includes('--dry-run');
try {
  await db.connect(); await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-overtime-v1'))");
  const exists=await db.query("select count(*)::int n from public.lembur where nomor_spl like 'SPL/DEMO/%'");
  if(exists.rows[0].n) throw new Error('Lembur demo sudah ada.');
  const people=await db.query("select id,nik from public.karyawan where nik in ('9900000000000001','9900000000000002','9900000000000003','9900000000000004') and status='AKTIF' order by nik");
  if(people.rowCount!==4) throw new Error('Empat karyawan demo aktif diperlukan.');
  const session=randomUUID();
  await db.query('insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())',[session,hr]);
  await db.query("select set_config('request.jwt.claims',$1,true),set_config('request.jwt.claim.sub',$2,true),set_config('request.jwt.claim.role','authenticated',true)",[JSON.stringify({sub:hr,session_id:session,role:'authenticated'}),hr]);
  await db.query('set local role authenticated');
  for(const [index,k] of people.rows.entries()){
    const date=['2026-11-23','2026-11-24','2026-11-25','2026-11-26'][index];
    const id=(await db.query("select public.ajukan_lembur($1,$2,$3,$4,$5) id",[k.id,date,(index+1)*45,`SPL/DEMO/2026/${index+1}`,['Penyelesaian pesanan produksi','Rekonsiliasi dokumen bulanan','Persiapan pengiriman','Perhitungan stok akhir bulan'][index]])).rows[0].id;
    if(index===3) await db.query("select public.batalkan_lembur($1,'Jadwal pekerjaan dipindahkan')",[id]);
  }
  await db.query('reset role');
  await db.query("select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','',true)");
  await db.query('delete from auth.sessions where id=$1',[session]);
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:lembur] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 3 pengajuan menunggu dan 1 dibatalkan.\n`);
} catch(error) {await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:lembur] Gagal: ${error.message}\n`);process.exitCode=1;} finally {await db.end();}
