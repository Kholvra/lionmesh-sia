#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL, 'Seed demo hanya untuk database lokal.');
const db = new Client({connectionString: DB_URL});
const accountant = 'f0080000-0000-4000-8100-000000000007';
const reviewer = 'f0080000-0000-4000-8100-000000000107';
const finance = 'f0080000-0000-4000-8100-000000000008';
const dry = process.argv.includes('--dry-run');
try {
  await db.connect();
  await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-invoices-v1'))");
  const existing = await db.query("select count(*)::int n from public.invoice_pemasok where nomor_invoice like 'SIAP-DEMO-INV-%'");
  if (existing.rows[0].n) throw new Error('Invoice demo sudah ada.');
  await db.query(`insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',$1,'authenticated','authenticated','reviewer-demo@lionmesh.test','','2026-01-01','{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now(),'','','','')`,[reviewer]);
  await db.query("update public.profiles set display_name='Akuntan Reviewer Demo', peran='Accounting', aktif=true where id=$1",[reviewer]);
  const receipts = await db.query(`select p.dokumen_id, pi.id item_id, pi.qty_lulus, poi.harga_satuan, poi.produk_id, pr.kode, o.pemasok_id
    from public.penerimaan p join public.penerimaan_item pi on pi.penerimaan_id=p.dokumen_id
    join public.po_item poi on poi.id=pi.po_item_id join public.produk pr on pr.id=poi.produk_id
    join public.po o on o.dokumen_id=p.po_id where pr.kode like 'DEMO2026-%-BAHAN' order by pr.kode`);
  if (receipts.rowCount !== 3) throw new Error('Tiga penerimaan demo 2026 harus tersedia.');
  for (const [idx,row] of receipts.rows.entries()) {
    const amount = Number(row.qty_lulus)*Number(row.harga_satuan);
    const ppn = Math.round(amount*0.11);
    const lines = [{penerimaan_item_id:row.item_id,qty:String(row.qty_lulus),harga_satuan_dpp:String(row.harga_satuan)}];
    const result=await db.query('select public.catat_invoice_pemasok($1,$2,$3,30,$4,$5,$6::jsonb,$7) result',[row.dokumen_id,`SIAP-DEMO-INV-${idx+1}`,'2026-11-24',`SIAP-DEMO-PAJAK-${idx+1}`,idx===2?ppn+10000:ppn,JSON.stringify(lines),accountant]);
    const invoice=result.rows[0].result;
    if (idx<2) {
      if(invoice.status!=='COCOK') throw new Error(`Invoice seharusnya cocok: ${JSON.stringify(invoice)}`);
      const doc=await db.query('select versi from public.dokumen where id=$1',[invoice.invoice_id]);
      await db.query('select public.sahkan_invoice_pemasok($1,$2,$3)',[invoice.invoice_id,doc.rows[0].versi,reviewer]);
      if (idx===0) {
        const bank=await db.query('select id from public.rekening_bank where aktif order by id limit 1');
        if (!bank.rowCount) throw new Error('Rekening bank aktif tidak tersedia.');
        await db.query("select public.catat_pembayaran_pemasok($1,$2,$3,'2026-11-27',$4)",[row.pemasok_id,bank.rows[0].id,Math.round((amount+ppn)/2),finance]);
      }
    } else if(invoice.status!=='SELISIH') throw new Error('Invoice selisih tidak terbentuk.');
  }
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:invoices] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 2 invoice tercatat, 1 selisih, 1 pembayaran menunggu verifikasi.\n`);
} catch(error) { await db.query('rollback').catch(()=>{}); process.stderr.write(`[seed:invoices] Gagal: ${error.message}\n`); process.exitCode=1; }
finally { await db.end(); }
