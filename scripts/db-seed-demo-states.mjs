#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';

validasiLokal(DB_URL, 'Seed demo hanya untuk database lokal.');
const db = new Client({ connectionString: DB_URL });
const hr = 'f0080000-0000-4000-8100-000000000011';
const gudang = 'f0080000-0000-4000-8100-000000000003';
const purchasing = 'f0080000-0000-4000-8100-000000000004';
const warehouse = 'f0080000-0000-4000-8000-000000000002';
const unit = 'f0080000-0000-4000-8000-000000000001';
const dry = process.argv.includes('--dry-run');
try {
  await db.connect();
  await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-states-v1'))");
  const exists = await db.query("select count(*)::int n from public.karyawan where nik like '99000000000000%'");
  if (exists.rows[0].n) throw new Error('Data demo status sudah ada; tidak membuat duplikat.');
  const session = randomUUID();
  await db.query('insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())', [session,hr]);
  await db.query("select set_config('request.jwt.claims',$1,true), set_config('request.jwt.claim.sub',$2,true), set_config('request.jwt.claim.role','authenticated',true)", [JSON.stringify({sub:hr,session_id:session,role:'authenticated'}),hr]);
  await db.query('set local role authenticated');
  for (const [index,nama,dept,job,tipe] of [[1,'Budi Santoso','1','1','PRODUKSI'],[2,'Dewi Lestari','2','3','NON_PRODUKSI'],[3,'Ahmad Fauzi','1','1','PRODUKSI'],[4,'Maya Putri','3','4','NON_PRODUKSI'],[5,'Rudi Hartono','4','5','NON_PRODUKSI'],[6,'Nina Sari','2','3','NON_PRODUKSI']]) {
    const nik = `99000000000000${String(index).padStart(2,'0')}`;
    const dep = `f0160000-0000-4000-8100-00000000000${dept}`;
    const jab = `f0160000-0000-4000-8200-00000000000${job}`;
    const result = await db.query("select public.create_karyawan($1,$2,$3::uuid,$4::uuid,'TK/0',$5,'2026-01-02','BCA',$6,$2,3000000,'2026-01-02') id", [nik,nama,dep,jab,tipe,`9900000${index}`]);
    if (index >= 5) await db.query("select public.nonaktifkan_karyawan($1,'2026-10-31')",[result.rows[0].id]);
  }
  await db.query('reset role');
  await db.query("select set_config('request.jwt.claims','',true), set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claim.role','',true)");
  await db.query('delete from auth.sessions where id=$1',[session]);
  const product = await db.query("select id from public.produk where kode='DEMO2026-D-BAHAN'");
  if (!product.rows[0]) throw new Error('Jalankan seed transaksi demo 2026 terlebih dahulu.');
  for (let i=1; i<=3; i++) {
    const lines = JSON.stringify([{produk_id:product.rows[0].id,satuan_id:unit,qty:String(50*i)}]);
    const pr = await db.query("select public.ajukan_pr($1,$2,'2026-12-10',$3::jsonb,$4,null,'2026-11-29') result",[gudang,warehouse,lines,`Kebutuhan bahan demo ${i}`]);
    const id=pr.rows[0].result.permintaan_id;
    if (i>1) {
      const doc=await db.query('select versi from public.dokumen where id=$1',[id]);
      await db.query('select public.periksa_pr($1,$2,$3)',[id,doc.rows[0].versi,purchasing]);
    }
  }
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:states] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 6 karyawan (4 aktif, 2 nonaktif), 3 permintaan pembelian (1 diajukan, 2 menunggu persetujuan).\n`);
} catch(error) {
  await db.query('rollback').catch(()=>{});
  process.stderr.write(`[seed:states] Gagal: ${error.message}\n`);
  process.exitCode=1;
} finally { await db.end(); }
