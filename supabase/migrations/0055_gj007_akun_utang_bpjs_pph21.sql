-- ISSUE-05: akun liabilitas payroll tersedia tanpa bergantung pada seed demo.
-- Nomor 211/212 mengikuti GJ-007; seed COA memakai id dan nomor yang sama.

insert into public.akun (id, nomor, nama, peran) values
    ('f0060000-0000-4000-8000-000000000019', '211', 'Utang BPJS', 'utang_bpjs'),
    ('f0060000-0000-4000-8000-000000000020', '212', 'Utang PPh 21', 'utang_pph21')
on conflict do nothing;
