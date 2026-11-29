-- PD: hapus akun duplikat yang ditanam 0041_retur_penjualan.sql agar seed
-- kanonik 0011_fnd_006_coa.sql bisa diterapkan. Seed 0011 menetapkan nomor
-- 122 untuk persediaan_barang_jadi (src/core/ledger/rules.ts:25), bukan 114,
-- serta ID tetap untuk akun penjualan dan hpp. Baris 0039 (ppn_keluaran)
-- tidak tersentuh.

delete from public.akun where peran = 'persediaan_barang_jadi' and nomor = '114';

delete from public.akun where peran in ('penjualan','hpp') and id not in ('f0060000-0000-4000-8000-000000000010','f0060000-0000-4000-8000-000000000011');
