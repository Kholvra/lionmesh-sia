-- Hotfix: PENGIRIMAN journals rejected their own operational role.
-- `buat_pengiriman` grants ["Gudang", "Pengiriman"], but the source's
-- peran_berhak was ["Gudang", "Accounting", "Penjualan"], so a Pengiriman user
-- creating a shipment with HPP > 0 always failed with
-- 'Anda tidak berwenang memposting transaksi ini' (the action fails closed).
-- Forward-only; the 0042 registration row is updated, not rewritten.

update public.jenis_sumber_jurnal
set peran_berhak = array['Gudang', 'Accounting', 'Penjualan', 'Pengiriman']
where kode = 'PENGIRIMAN'
  and not ('Pengiriman' = any (peran_berhak));
