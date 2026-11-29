-- PG-008 / GJ-007: akun 603 disahkan D-77 sebagai akun selisih pembulatan
-- lintas siklus. Nama dan peran placeholder diganti; migrasi 0045 menerapkan
-- perubahan yang sama pada database yang sudah ada.

insert into public.akun (id, nomor, nama, peran) values
  ('f0060000-0000-4000-8000-000000000017', '113', 'PPN masukan', 'ppn_masukan'),
  ('f0060000-0000-4000-8000-000000000018', '603', 'Selisih pembulatan', 'selisih_pembulatan')
on conflict (peran) do nothing;
