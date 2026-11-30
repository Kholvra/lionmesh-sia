#!/usr/bin/env node
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';

validasiLokal(DB_URL, 'Perbaikan demo hanya untuk database lokal.');
const db = new Client({ connectionString: DB_URL });
try {
  await db.connect();
  const result = await db.query(`
    update public.pengiriman p set status = 'DIKIRIM'
    from public.dokumen d, public.pesanan s, public.pelanggan c
    where p.dokumen_id = d.id and p.pesanan_id = s.id and s.pelanggan_id = c.id
      and c.kode_pelanggan = any($1::text[])
      and p.status = 'DRAFT' and d.status = 'DIKIRIM'
      and p.jurnal_hpp_id is not null
      and exists (select 1 from public.faktur f where f.pengiriman_id = p.id and f.status <> 'DRAFT')
      and exists (select 1 from public.mutasi_stok m where m.sumber_tipe = 'PENGIRIMAN' and m.sumber_id = p.id)
  `, [['DEMO2025-A-PLG', 'DEMO2025-B-PLG', 'DEMO2025-C-PLG', 'DEMO2026-D-PLG', 'DEMO2026-E-PLG', 'DEMO2026-F-PLG']]);
  process.stdout.write(`[seed:shipment-fix] ${result.rowCount} status pengiriman demo diselaraskan.\n`);
} catch (error) {
  process.stderr.write(`[seed:shipment-fix] Gagal: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.end();
}
