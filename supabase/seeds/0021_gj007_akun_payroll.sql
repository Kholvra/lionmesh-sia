-- GJ-007: dua akun kewajiban payroll yang belum ada di COA (FND-006).
-- Nomor 211 dan 212 adalah PLACEHOLDER dan belum final; tech lead atau
-- Accounting mengonfirmasi atau menggantinya (pola yang sama dengan PG-008).
-- Selisih pembulatan memakai akun 603 (D-77), jadi tidak ditambah di sini.

insert into public.akun (id, nomor, nama, peran) values
  ('f0060000-0000-4000-8000-000000000301', '211', 'Utang BPJS', 'utang_bpjs'),
  ('f0060000-0000-4000-8000-000000000302', '212', 'Utang PPh 21', 'utang_pph21')
on conflict (peran) do nothing;
