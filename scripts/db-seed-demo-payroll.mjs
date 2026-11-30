#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
import { pasangPemuatTs } from './lib/ts-loader.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
pasangPemuatTs();
const { hitungPayroll } = await import('../src/modules/penggajian/payroll/hitung.ts');
const { tabelTarif } = await import('../src/modules/penggajian/payroll/tarif.ts');
const { susunBarisAkrual } = await import('../src/modules/penggajian/jurnal/rules.ts');
const db=new Client({connectionString:DB_URL});
const actors={hr:'f0080000-0000-4000-8100-000000000011', supervisor:'f0080000-0000-4000-8100-000000000012', accounting:'f0080000-0000-4000-8100-000000000007', direksi:'f0080000-0000-4000-8100-000000000010'};
const periods=[{kode:'2026-07',nama:'Juli 2026',mulai:'2026-06-21',selesai:'2026-07-20',status:'REVISI'},{kode:'2026-08',nama:'Agustus 2026',mulai:'2026-07-21',selesai:'2026-08-20',status:'DISETUJUI'},{kode:'2026-09',nama:'September 2026',mulai:'2026-08-21',selesai:'2026-09-20',status:'DRAFT_TERHITUNG'}];
const dry=process.argv.includes('--dry-run');
async function asActor(actor,fn){
  const session=randomUUID();
  await db.query('insert into auth.sessions (id,user_id,created_at,updated_at) values ($1,$2,now(),now())',[session,actor]);
  await db.query("select set_config('request.jwt.claims',$1,true),set_config('request.jwt.claim.sub',$2,true),set_config('request.jwt.claim.role','authenticated',true)",[JSON.stringify({sub:actor,session_id:session,role:'authenticated'}),actor]);
  await db.query('set local role authenticated');
  const result=await fn();
  await db.query('reset role');
  await db.query("select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','',true)");
  await db.query('delete from auth.sessions where id=$1',[session]);
  return result;
}
async function seedPeriod(period){
  const doc=(await db.query("select public.buat_dokumen('PERIODE_GAJI',$1,null,$2) result",[actors.hr,period.mulai])).rows[0].result.dokumen;
  const id=(await db.query('insert into public.periode_gaji (dokumen_id,kode,nama,tanggal_mulai,tanggal_selesai,created_by,updated_by) values ($1,$2,$3,$4,$5,$6,$6) returning id',[doc.id,period.kode,period.nama,period.mulai,period.selesai,actors.hr])).rows[0].id;
  const people=(await db.query(`select k.id,k.nama,k.nik,k.tipe,k.jabatan_id,k.tanggal_masuk::text,k.tanggal_keluar::text,d.nama departemen,p.kode ptkp,
    (select nominal from public.gaji_pokok_histori g where g.karyawan_id=k.id and g.tanggal_berlaku <= $2 order by g.tanggal_berlaku desc limit 1) gaji
    from public.karyawan k join public.departemen d on d.id=k.departemen_id join public.kategori_ptkp p on p.id=k.kategori_ptkp_id
    where k.tanggal_masuk <= $2 and (k.tanggal_keluar is null or k.tanggal_keluar >= $1) order by k.nik`,[period.mulai,period.selesai])).rows;
  if(!people.length||people.some(k=>k.gaji===null)) throw new Error(`Gaji atau karyawan ${period.kode} belum tersedia.`);
  const days=(await db.query("select d::date::text tanggal from generate_series($1::date,$2::date,'1 day') d where extract(isodow from d)<6 order by d",[period.mulai,period.selesai])).rows.map(x=>x.tanggal);
  const input=[];
  for(const [index,k] of people.entries()){
    let hadir=0,alpha=0;
    const personalDays=days.filter(day=>day>=k.tanggal_masuk&&(!k.tanggal_keluar||day<=k.tanggal_keluar));
    for(const [dayIndex,date] of personalDays.entries()){
      const attendance=dayIndex===3&&index%4===0?'SAKIT':dayIndex===5&&index%5===0?'IZIN':dayIndex===8&&index%6===0?'ALPHA':dayIndex===10&&index%7===0?'CUTI':'HADIR';
      if(attendance==='HADIR') hadir++; if(attendance==='ALPHA') alpha++;
      const pd=(await db.query("select public.buat_dokumen('PRESENSI',$1,null,$2) result",[actors.hr,date])).rows[0].result.dokumen;
      await db.query("insert into public.presensi (dokumen_id,karyawan_id,tanggal,kehadiran,jam_masuk,jam_pulang,sumber,created_by,updated_by) values ($1,$2,$3,$4,case when $4='HADIR' then '08:00'::time end,case when $4='HADIR' then '17:00'::time end,'IMPOR',$5,$5)",[pd.id,k.id,date,attendance,actors.hr]);
    }
    input.push({id:k.id,nama:k.nama,nik:k.nik,departemen:k.departemen,jabatanId:k.jabatan_id,ptkpKode:k.ptkp,tanggalMasuk:k.tanggal_masuk,tanggalKeluar:k.tanggal_keluar,gajiPokok:Number(k.gaji),hariHadir:hadir,hariAlpha:alpha,adaPresensiTervalidasi:true,lembur:[]});
  }
  await asActor(actors.hr,()=>db.query('select public.rekap_periode($1)',[id]));
  const departments=(await db.query('select public.gj_departemen_periode($1) id',[id])).rows;
  await asActor(actors.supervisor,async()=>{for(const dep of departments) await db.query('select public.validasi_departemen($1,$2)',[id,dep.id]);});
  const calculated=hitungPayroll(period,input,tabelTarif());
  if(!calculated.ok) throw new Error(calculated.message);
  const payload=calculated.data.baris.map(b=>({karyawan_id:b.karyawanId,nama:b.nama,nik:b.nik,departemen:b.departemen,perlu_penyesuaian_tahunan:b.perluPenyesuaianTahunan,komponen:b.komponen.map(k=>({kode:k.kode,label:k.label,jenis:k.jenis,nilai:k.nilai,nilai_mentah:k.nilaiMentah,dasar:k.dasar,versi_tarif:k.versiTarif}))}));
  await asActor(actors.hr,()=>db.query('select public.simpan_draft_payroll($1,$2::jsonb,$3::jsonb,$4::jsonb)',[id,JSON.stringify(calculated.data.versiTarif),JSON.stringify(calculated.data.ditandai),JSON.stringify(payload)]));
  if(period.status!=='DRAFT_TERHITUNG') await asActor(actors.accounting,()=>db.query("select public.periksa_payroll($1,'Diperiksa untuk demo')",[id]));
  if(period.status==='REVISI') await asActor(actors.accounting,()=>db.query("select public.kembalikan_payroll($1,'Periksa kembali tunjangan kehadiran')",[id]));
  if(period.status==='DISETUJUI') {
    const types=new Map(people.map(k=>[k.id,k.tipe]));
    const accrual=susunBarisAkrual(calculated.data.baris.map(b=>({karyawanId:b.karyawanId,nama:b.nama,nik:b.nik,departemen:b.departemen,tipe:types.get(b.karyawanId),komponen:b.komponen.map(k=>({kode:k.kode,jenis:k.jenis,nilai:String(k.nilai),nilaiMentah:k.nilaiMentah.toFixed(4)}))})));
    if(!accrual.ok) throw new Error(accrual.message);
    await asActor(actors.direksi,()=>db.query("select public.gj007_akrual_payroll($1,'Disetujui untuk demo',$2::jsonb)",[id,JSON.stringify(accrual.data.map(b=>({akun_peran:b.akunPeran,debit:b.debit,kredit:b.kredit})))]));
  }
  const check=(await db.query('select status from public.dokumen where id=$1',[doc.id])).rows[0].status;
  if(check!==period.status) throw new Error(`Status ${period.kode}: ${check}`);
  return {kode:period.kode,karyawan:people.length,presensi:people.length*days.length,status:check};
}
try {
  await db.connect(); await db.query('begin'); await db.query("select pg_advisory_xact_lock(hashtext('siap-demo-payroll-v1'))");
  const conflict=await db.query('select kode from public.periode_gaji where kode=any($1::text[])',[periods.map(p=>p.kode)]);
  if(conflict.rowCount) throw new Error('Periode demo sudah ada: '+conflict.rows.map(p=>p.kode).join(', '));
  const results=[]; for(const period of periods) results.push(await seedPeriod(period));
  await db.query(dry?'rollback':'commit');
  process.stdout.write(`[seed:payroll] ${dry?'Simulasi dibatalkan':'Tersimpan'}: ${JSON.stringify(results)}\n`);
} catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:payroll] Gagal: ${error.message}\n`);process.exitCode=1;} finally {await db.end();}
