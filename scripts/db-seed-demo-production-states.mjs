#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const production='f0080000-0000-4000-8100-000000000006';
const warehouseActor='f0080000-0000-4000-8100-000000000003';
const warehouse='f0080000-0000-4000-8000-000000000002';
const unit='f0080000-0000-4000-8000-000000000001';
const dry=process.argv.includes('--dry-run');
try {
  await db.connect(); await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-wo-states-v1'))");
  const exists=await db.query("select count(*)::int n from public.perintah_produksi where keterangan like 'SIAP-DEMO-SPK-%'");
  if(exists.rows[0].n) throw new Error('SPK demo tambahan sudah ada.');
  for(const [index,tag] of ['D','E'].entries()){
    const products=await db.query('select id,kode from public.produk where kode=any($1::text[])',[[`DEMO2026-${tag}-FG`,`DEMO2026-${tag}-BAHAN`]]);
    const fg=products.rows.find(p=>p.kode.endsWith('-FG')); const material=products.rows.find(p=>p.kode.endsWith('-BAHAN'));
    if(!fg||!material) throw new Error(`Produk ${tag} belum tersedia.`);
    const bom=(await db.query("select public.k10_simpan_versi_bom($1,$2,'2026-11-27',2,2,$3::jsonb,$4) result",[production,fg.id,JSON.stringify([{komponen_produk_id:material.id,satuan_id:unit,qty_per_unit:1,urutan:1}]),`SIAP-DEMO-BOM-${tag}`])).rows[0].result;
    const wo=(await db.query("select public.k10_buat_spk($1,$2,$3,$4,'2026-11-28','2026-12-15',500,$5,$6) result",[production,fg.id,bom.versi_id,warehouse,`SIAP-DEMO-WO-${tag}`,`SIAP-DEMO-SPK-${tag}`])).rows[0].result;
    if(index===1) await db.query('select public.k10_cek_bahan_spk($1,$2,$3)',[warehouseActor,wo.wo_id,`SIAP-DEMO-CHECK-${tag}`]);
  }
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:produksi] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 1 SPK direncanakan dan 1 kekurangan bahan.\n`);
} catch(error) {await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:produksi] Gagal: ${error.message}\n`);process.exitCode=1;} finally {await db.end();}
