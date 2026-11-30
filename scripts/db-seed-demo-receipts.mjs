#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL, 'Seed demo hanya untuk database lokal.');
const db = new Client({connectionString: DB_URL});
const finance = 'f0080000-0000-4000-8100-000000000008';
const accounting = 'f0080000-0000-4000-8100-000000000007';
const dry = process.argv.includes('--dry-run');
try {
  await db.connect(); await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-receipts-v1'))");
  const existing=await db.query("select count(*)::int n from public.pembayaran where nomor_referensi like 'SIAP-DEMO-BKM-%'");
  if(existing.rows[0].n) throw new Error('Penerimaan demo sudah ada.');
  const faktur=await db.query(`select f.id,f.dokumen_id,f.pelanggan_id,f.total,f.sisa_piutang,f.status,p.kode_pelanggan
    from public.faktur f join public.pelanggan p on p.id=f.pelanggan_id where p.kode_pelanggan in ('DEMO2026-D-PLG','DEMO2026-E-PLG','DEMO2026-F-PLG') order by p.kode_pelanggan`);
  if(faktur.rowCount!==3 || faktur.rows.some(f=>f.status!=='DITERBITKAN'||Number(f.total)!==Number(f.sisa_piutang))) throw new Error('Tiga faktur demo belum tersedia atau sudah diubah.');
  for(const [idx,f] of faktur.rows.entries()) {
    const nominal=idx===0?Number(f.total):Math.round(Number(f.total)/2);
    const doc=(await db.query("select public.buat_dokumen('BKM',$1,$2,'2026-11-28') result",[finance,nominal])).rows[0].result.dokumen;
    const payment=(await db.query(`insert into public.pembayaran (dokumen_id,nomor,pelanggan_id,tanggal,nominal,metode,nomor_referensi,status,created_by,updated_by)
      values ($1,$2,$3,'2026-11-28',$4,'Transfer',$5,'DICATAT',$6,$6) returning id`,[doc.id,doc.nomor,f.pelanggan_id,nominal,`SIAP-DEMO-BKM-${idx+1}`,finance])).rows[0];
    if(idx===2) continue;
    const journal=(await db.query(`select public.post_journal('2026-11-28 09:00:00 Asia/Jakarta','PENERIMAAN',$1,$2,'VERIFIKASI_PEMBAYARAN',$3::jsonb,'IDR',$4,null) result`,[payment.id,doc.nomor,JSON.stringify([{akun_peran:'kas_bank',debit:String(nominal),kredit:'0'},{akun_peran:'piutang_usaha',debit:'0',kredit:String(nominal)}]),accounting])).rows[0].result;
    await db.query('insert into public.pembayaran_alokasi (pembayaran_id,faktur_id,nominal) values ($1,$2,$3)',[payment.id,f.id,nominal]);
    const status=idx===0?'LUNAS':'SEBAGIAN_LUNAS';
    await db.query('update public.faktur set sisa_piutang=$2,status=$3,updated_by=$4 where id=$1',[f.id,Number(f.total)-nominal,status,accounting]);
    const version=(await db.query('select versi from public.dokumen where id=$1',[f.dokumen_id])).rows[0].versi;
    await db.query("select public.pindah_status_dokumen($1,$2,$3,'BAYAR',$4,$5)",[f.dokumen_id,version,status,accounting,`Alokasi penerimaan ${doc.nomor}`]);
    await db.query("select public.pindah_status_dokumen($1,$2,'TERVERIFIKASI','VERIFIKASI',$3)",[doc.id,doc.versi,accounting]);
    await db.query("update public.pembayaran set status='TERVERIFIKASI',jurnal_id=$2,diverifikasi_oleh=$3,diverifikasi_at=now(),updated_by=$3 where id=$1",[payment.id,journal.jurnal_id,accounting]);
  }
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:receipts] ${dry?'Simulasi dibatalkan':'Tersimpan'}: 1 lunas, 1 dibayar sebagian, 1 menunggu verifikasi.\n`);
} catch(error) { await db.query('rollback').catch(()=>{}); process.stderr.write(`[seed:receipts] Gagal: ${error.message}\n`); process.exitCode=1; }
finally { await db.end(); }
