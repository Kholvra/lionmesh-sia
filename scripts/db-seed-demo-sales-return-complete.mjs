#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const sales='f0080000-0000-4000-8100-000000000001',accounting='f0080000-0000-4000-8100-000000000007',qc='f0080000-0000-4000-8100-000000000005';
const reason='SIAP DEMO: retur selesai setelah pemeriksaan QC';
const dry=process.argv.includes('--dry-run');
try {
 await db.connect();await db.query('begin');await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-sales-return-complete-v1'))");
 if((await db.query('select 1 from public.retur_penjualan where alasan=$1',[reason])).rowCount)throw new Error('Retur selesai demo sudah ada.');
 const f=(await db.query(`select f.id,f.pelanggan_id,f.sisa_piutang,f.tarif_ppn,fi.id item_id,fi.produk_id,fi.harga_satuan,fi.diskon_persen,gi.gudang_id,p.kode_pelanggan
 from public.faktur f join public.pelanggan p on p.id=f.pelanggan_id join public.faktur_item fi on fi.faktur_id=f.id join public.pengiriman_item gi on gi.id=fi.pengiriman_item_id
 where p.kode_pelanggan='DEMO2026-F-PLG' and f.status in ('DITERBITKAN','SEBAGIAN_LUNAS')`)).rows[0];
 if(!f)throw new Error('Faktur demo yang masih terbuka tidak ditemukan.');
 const qty=3,dpp=qty*Number(f.harga_satuan)*(1-Number(f.diskon_persen)/100),ppn=Math.round(dpp*Number(f.tarif_ppn)*100)/100,total=dpp+ppn;
 if(Number(f.sisa_piutang)<total)throw new Error('Sisa piutang tidak cukup untuk kredit memo.');
 const doc=(await db.query("select public.buat_dokumen('RJ',$1,null,'2026-11-29') result",[sales])).rows[0].result.dokumen;
 const header=(await db.query("insert into public.retur_penjualan (dokumen_id,nomor,faktur_id,pelanggan_id,tanggal,alasan,status,created_by,updated_by) values ($1,$2,$3,$4,'2026-11-29',$5,'DIAJUKAN',$6,$6) returning id",[doc.id,doc.nomor,f.id,f.pelanggan_id,reason,sales])).rows[0];
 const item=(await db.query('insert into public.retur_penjualan_item (retur_id,faktur_item_id,produk_id,gudang_id,qty_retur,harga_satuan,diskon_persen) values ($1,$2,$3,$4,$5,$6,$7) returning id',[header.id,f.item_id,f.produk_id,f.gudang_id,qty,f.harga_satuan,f.diskon_persen])).rows[0];
 await db.query("select public.pindah_status_dokumen($1,$2,'DISETUJUI','SETUJUI',$3,'Disetujui Accounting')",[doc.id,doc.versi,accounting]);
 await db.query("update public.retur_penjualan set status='DISETUJUI',disetujui_oleh=$2,disetujui_at=now(),updated_by=$2 where id=$1",[header.id,accounting]);
 const saldo=(await db.query('select harga_rata from public.saldo_stok where produk_id=$1 and gudang_id=$2',[f.produk_id,f.gudang_id])).rows[0];
 if(!saldo||Number(saldo.harga_rata)<=0)throw new Error('Harga rata-rata stok demo tidak tersedia.');
 const stok=(await db.query("select public.catat_mutasi_stok($1,$2,'2026-11-29 09:00:00 Asia/Jakarta','MASUK',$3,$4,'RETUR',$5,$6,$7) result",[f.produk_id,f.gudang_id,qty,saldo.harga_rata,header.id,`Retur penjualan ${doc.nomor}`,qc])).rows[0].result;
 const nominalStok=Number(stok.nilai);
 const post=async(trigger,lines)=>(await db.query("select public.post_journal('2026-11-29 09:00:00 Asia/Jakarta','RETUR',$1,$2,$3,$4::jsonb,'IDR',$5,null) result",[header.id,doc.nomor,trigger,JSON.stringify(lines),qc])).rows[0].result.jurnal_id;
 const memo=await post('KREDIT_MEMO_RETUR',[{akun_peran:'penjualan',debit:String(dpp),kredit:'0'},{akun_peran:'ppn_keluaran',debit:String(ppn),kredit:'0'},{akun_peran:'piutang_usaha',debit:'0',kredit:String(total)}]);
 const hpp=await post('PEMBALIK_HPP_RETUR',[{akun_peran:'persediaan_barang_jadi',debit:String(nominalStok),kredit:'0'},{akun_peran:'hpp',debit:'0',kredit:String(nominalStok)}]);
 await db.query('update public.retur_penjualan_item set qty_lulus=$2,dpp=$3,ppn=$4,total=$5,nilai_masuk_stok=$6 where id=$1',[item.id,qty,dpp,ppn,total,nominalStok]);
 await db.query('update public.faktur set sisa_piutang=sisa_piutang-$2,updated_by=$3,updated_at=now() where id=$1',[f.id,total,qc]);
 const version=(await db.query('select versi from public.dokumen where id=$1',[doc.id])).rows[0].versi;
 await db.query("select public.pindah_status_dokumen($1,$2,'SELESAI','SELESAI',$3,'QC lulus dan kredit memo diterbitkan')",[doc.id,version,qc]);
 await db.query("update public.retur_penjualan set status='SELESAI',qc_diperiksa_oleh=$2,qc_diperiksa_at=now(),qc_catatan='QC lulus',total_dpp=$3,total_ppn=$4,total_kredit_memo=$5,jurnal_kredit_memo_id=$6,jurnal_hpp_id=$7,updated_by=$2,updated_at=now() where id=$1",[header.id,qc,dpp,ppn,total,memo,hpp]);
 await db.query(dry?'rollback':'commit');process.stdout.write(`[seed:sales-return-complete] ${dry?'Simulasi dibatalkan':'Tersimpan'}: retur selesai, kredit memo ${total}, stok masuk ${nominalStok}.\n`);
}catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:sales-return-complete] Gagal: ${error.message}\n`);process.exitCode=1;}finally{await db.end();}
