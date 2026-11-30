#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';
validasiLokal(DB_URL,'Seed demo hanya untuk database lokal.');
const db=new Client({connectionString:DB_URL});
const names={
 A:['PT Pilar Konstruksi Demo','PT Baja Cakra Demo','M6'],
 B:['PT Mitra Beton Demo','PT Kawat Sentosa Demo','M8'],
 C:['PT Cipta Gedung Demo','PT Metal Prima Demo','M10'],
 D:['PT Karya Infrastruktur Demo','PT Sumber Baja Demo','M6'],
 E:['PT Nusantara Beton Demo','PT Kawat Mandiri Demo','M8'],
 F:['PT Pembangunan Raya Demo','PT Baja Sejahtera Demo','M10'],
};
try {
 await db.connect();await db.query('begin');
 let changed=0;
 for(const [tag,[customer,supplier,size]] of Object.entries(names)){
  const year=tag<'D'?'2025':'2026';const code=`DEMO${year}-${tag}-PLG`;
  changed+=(await db.query('update public.pelanggan set nama=$1 where kode_pelanggan=$2 and nama=$3',[customer,code,`Pelanggan uji DEMO ${code}`])).rowCount;
  changed+=(await db.query('update public.pemasok set nama=$1 where nama=$2',[supplier,`Pemasok uji DEMO ${tag}-SUP`])).rowCount;
  for(const [suffix,label] of [['FG','Wiremesh'],['BAHAN','Kawat baja']]){
   const product=`DEMO${year}-${tag}-${suffix}`;
   changed+=(await db.query('update public.produk set nama=$1 where kode=$2 and nama=$3',[`${label} ${size} · Demo`,product,`Kawat uji DEMO ${product}`])).rowCount;
  }
 }
 await db.query('commit');process.stdout.write(`[seed:names] ${changed} nama demo dirapikan.\n`);
}catch(error){await db.query('rollback').catch(()=>{});process.stderr.write(`[seed:names] Gagal: ${error.message}\n`);process.exitCode=1;}finally{await db.end();}
