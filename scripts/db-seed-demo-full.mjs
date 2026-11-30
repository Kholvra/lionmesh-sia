#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { Client } from 'pg';
import { DB_URL } from './lib/db-url.mjs';
import { validasiLokal } from './lib/local-host.mjs';

validasiLokal(DB_URL, 'Seed demo hanya untuk database lokal.');
const db = new Client({ connectionString: DB_URL });
const phases = [
  { name: 'transaksi 2025', file: 'scripts/db-seed-demo.mjs', query: "select count(*)::int n from public.produk where kode in ('DEMO2025-A-FG','DEMO2025-B-FG','DEMO2025-C-FG')", expected: 3 },
  { name: 'transaksi 2026', file: 'scripts/db-seed-demo-2026.mjs', query: "select count(*)::int n from public.produk where kode in ('DEMO2026-D-FG','DEMO2026-E-FG','DEMO2026-F-FG')", expected: 3 },
  { name: 'karyawan dan permintaan', file: 'scripts/db-seed-demo-states.mjs', query: "select count(*)::int n from public.karyawan where nik like '99000000000000%'", expected: 6 },
  { name: 'invoice dan utang', file: 'scripts/db-seed-demo-invoices.mjs', query: "select count(*)::int n from public.invoice_pemasok where nomor_invoice like 'SIAP-DEMO-INV-%'", expected: 3 },
  { name: 'transfer pemasok', file: 'scripts/db-seed-demo-supplier-transfers.mjs', query: "select count(distinct p.dokumen_id)::int n from public.pembayaran_pemasok p join public.pembayaran_pemasok_alokasi a on a.pembayaran_id=p.dokumen_id join public.invoice_pemasok i on i.dokumen_id=a.invoice_id where i.nomor_invoice='SIAP-DEMO-INV-2' and (p.bukti_transfer_path='siap-demo/pemasok-e.png' or p.alasan_gagal='SIAP DEMO: rekening tujuan tidak aktif')", expected: 2 },
  { name: 'penerimaan pembayaran', file: 'scripts/db-seed-demo-receipts.mjs', query: "select count(*)::int n from public.pembayaran where nomor_referensi like 'SIAP-DEMO-BKM-%'", expected: 3 },
  { name: 'riwayat payroll', file: 'scripts/db-seed-demo-payroll.mjs', query: "select count(*)::int n from public.periode_gaji where kode in ('2026-07','2026-08','2026-09')", expected: 3 },
  { name: 'payroll siap bayar', file: 'scripts/db-seed-demo-payroll-paid.mjs', query: "select count(*)::int n from public.periode_gaji where kode in ('2026-05','2026-06')", expected: 2 },
  { name: 'pembayaran dan slip gaji', file: 'scripts/db-seed-demo-payments.mjs', query: "select count(*)::int n from public.batch_transfer_gaji b join public.periode_gaji p on p.id=b.periode_gaji_id where p.kode in ('2026-06','2026-08') and b.bukti_path in ('siap-demo/2026-06-batch.png','siap-demo/2026-08-batch.png')", expected: 2 },
  { name: 'pengajuan lembur', file: 'scripts/db-seed-demo-lembur.mjs', query: "select count(*)::int n from public.lembur where nomor_spl like 'SPL/DEMO/%'", expected: 4 },
  { name: 'status produksi', file: 'scripts/db-seed-demo-production-states.mjs', query: "select count(*)::int n from public.perintah_produksi where keterangan like 'SIAP-DEMO-SPK-%'", expected: 2 },
  { name: 'QC dan retur pemasok', file: 'scripts/db-seed-demo-returns.mjs', query: "select count(*)::int n from public.produk where kode='SIAP-DEMO-BAHAN-QC'", expected: 1 },
  { name: 'status pesanan', file: 'scripts/db-seed-demo-sales-states.mjs', query: "select count(*)::int n from public.pelanggan where kode_pelanggan like 'SIAP-DEMO-PROSPEK-%'", expected: 2 },
  { name: 'retur penjualan', file: 'scripts/db-seed-demo-sales-returns.mjs', query: "select count(*)::int n from public.retur_penjualan where alasan like 'SIAP DEMO: pemeriksaan keluhan pelanggan %'", expected: 3 },
  { name: 'retur penjualan selesai', file: 'scripts/db-seed-demo-sales-return-complete.mjs', query: "select count(*)::int n from public.retur_penjualan where alasan='SIAP DEMO: retur selesai setelah pemeriksaan QC'", expected: 1 },
  { name: 'status pendapatan', file: 'scripts/db-seed-demo-sales-statuses.mjs', query: "select count(*)::int n from public.pelanggan where kode_pelanggan='SIAP-DEMO-STATUS-PLG'", expected: 1 },
  { name: 'SJ draft', file: 'scripts/db-seed-demo-sales-sj-draft.mjs', query: "select count(*)::int n from public.pengiriman p join public.pesanan s on s.id=p.pesanan_id join public.pelanggan c on c.id=s.pelanggan_id where c.kode_pelanggan like 'SIAP-DEMO-STATUS-%' and p.status='DRAFT'", expected: 1 },
  { name: 'status pengadaan', file: 'scripts/db-seed-demo-procurement-statuses.mjs', query: "select count(*)::int n from public.pemasok where nama='SIAP DEMO Status Supplier'", expected: 1 },
  { name: 'PO diterbitkan', file: 'scripts/db-seed-demo-procurement-po-issued.mjs', query: "select count(*)::int n from public.dokumen d join public.po p on p.dokumen_id=d.id join public.pemasok s on s.id=p.pemasok_id where s.nama='SIAP DEMO Status Supplier' and d.status='DITERBITKAN'", expected: 1 },
  { name: 'status produksi lengkap', file: 'scripts/db-seed-demo-production-statuses.mjs', query: "select count(*)::int n from public.perintah_produksi where keterangan like 'SIAP-DEMO-STATUS-%'", expected: 11 },
  { name: 'status penggajian', file: 'scripts/db-seed-demo-payroll-statuses.mjs', query: "select count(*)::int n from public.periode_gaji where kode in ('2027-01','2027-02')", expected: 2 },
  { name: 'payroll dibatalkan', file: 'scripts/db-seed-demo-payroll-cancelled.mjs', query: "select count(*)::int n from public.periode_gaji where kode='2027-03'", expected: 1 },
  { name: 'nama data demo', file: 'scripts/db-seed-demo-names.mjs', always: true },
  { name: 'konsistensi pengiriman demo', file: 'scripts/db-seed-demo-shipment-fix.mjs', always: true },
];
try {
  if (process.argv.length > 2) throw new Error('Perintah ini tidak menerima argumen.');
  await db.connect();
  for (const phase of phases) {
    if (phase.always) {
      const result = spawnSync(process.execPath, [phase.file], {stdio: 'inherit', env: process.env});
      if (result.status !== 0) throw new Error(`Tahap ${phase.name} gagal.`);
      continue;
    }
    const {rows} = await db.query(phase.query);
    if (rows[0].n === phase.expected) {
      process.stdout.write(`[seed:full] ${phase.name}: sudah ada.\n`);
      continue;
    }
    if (rows[0].n !== 0) throw new Error(`${phase.name}: hanya ${rows[0].n} dari ${phase.expected} penanda ditemukan; periksa database sebelum melanjutkan.`);
    const result = spawnSync(process.execPath, [phase.file], {stdio: 'inherit', env: process.env});
    if (result.status !== 0) throw new Error(`Tahap ${phase.name} gagal; tahap sebelumnya tetap tersimpan. Periksa penyebab sebelum menjalankan lagi.`);
    const verify = await db.query(phase.query);
    if (verify.rows[0].n !== phase.expected) throw new Error(`Penanda ${phase.name} tidak lengkap setelah tahap selesai.`);
  }
  process.stdout.write('[seed:full] Semua tahap seed yang tersedia sudah terpasang.\n');
} catch (error) { process.stderr.write(`[seed:full] ${error.message}\n`); process.exitCode=1; }
finally { await db.end(); }
