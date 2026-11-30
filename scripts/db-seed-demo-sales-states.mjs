#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const sales='f0080000-0000-4000-8100-000000000001';
const reviewer='f0080000-0000-4000-8100-000000000108';
const dry=process.argv.includes('--dry-run');
try {
 await db.connect(); await db.query('begin'); await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-sales-states-v1'))");
 const exists=await db.query("select count(*)::int n from public.pelanggan where kode_pelanggan like 'SIAP-DEMO-PROSPEK-%'");
 if(exists.rows[0].n) throw new Error('Pesanan demo tambahan sudah ada.');
 await db.query(`insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
 values ('00000000-0000-0000-0000-000000000000',$1,'authenticated','authenticated','sales-reviewer-demo@lionmesh.test','','2026-01-01','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now(),'','','','')`,[reviewer]);
 await db.query("update public.profiles set display_name='Penjualan Reviewer Demo',peran='Penjualan',aktif=true where id=$1",[reviewer]);
 const product=(await db.query("select id from public.produk where kode='DEMO2026-D-FG'")).rows[0];
 if(!product) throw new Error('Produk demo belum tersedia.');
 for(const [index,name] of ['PT Bina Karya Nusantara','PT Cipta Infrastruktur Prima'].entries()){
  const customer=(await db.query("insert into public.pelanggan (kode_pelanggan,nama,termin_hari,batas_kredit,status) values ($1,$2,30,50000000,'aktif') returning id",[`SIAP-DEMO-PROSPEK-${index+1}`,name])).rows[0];
  const doc=(await db.query("select public.buat_dokumen('SO',$1,11100000,'2026-11-29') result",[sales])).rows[0].result.dokumen;
  const order=(await db.query("insert into public.pesanan (dokumen_id,nomor,tanggal,pelanggan_id,termin_hari,status,nilai_kotor,dpp,ppn,total,tarif_ppn,created_by,updated_by) values ($1,$2,'2026-11-29',$3,30,'DRAFT',10000000,10000000,1100000,11100000,0.11,$4,$4) returning id",[doc.id,doc.nomor,customer.id,sales])).rows[0];
  await db.query("insert into public.pesanan_item (pesanan_id,produk_id,urutan,qty,harga_satuan,diskon_persen,nilai_kotor,diskon_nilai,dpp,ppn,total) values ($1,$2,1,500,20000,0,10000000,0,10000000,1100000,11100000)",[order.id,product.id]);
  if(index===1){
    await db.query("select public.revisi_dokumen($1,$2,$3,'Konfirmasi kembali jadwal pengiriman pelanggan')",[doc.id,doc.versi,reviewer]);
    await db.query("update public.pesanan set status='REVISI',alasan_revisi='Konfirmasi kembali jadwal pengiriman pelanggan',updated_by=$2 where id=$1",[order.id,reviewer]);
  }
 }
 await db.query(dry?'rollback':'commit');
 process.stdout.write(`[seed:sales] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 1 pesanan draft dan 1 revisi.\n`);
} catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:sales] Gagal: ${error.message}\n`);process.exitCode=1;} finally {await db.end();}
