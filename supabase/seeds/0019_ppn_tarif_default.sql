-- PD-002 / D-51a: tarif PPN aktif untuk pesanan penjualan.
-- Kunci unik konfigurasi pajak ada pada berlaku_mulai (uq_konfigurasi_pajak_mulai).

insert into public.konfigurasi_pajak (nama, ppn_persen, berlaku_mulai, aktif)
values ('PPN', 11.0000, '2022-04-01', true)
on conflict (berlaku_mulai) do nothing;
