-- ISSUE-22: BPJS pemberi kerja dihitung terpisah dari potongan karyawan.
--
-- Tarif BPJS menyimpan persentase pemberi kerja; komponen_gaji mendapat
-- jenis `pemberi_kerja`; akun 604/213 menampung beban dan liabilitasnya.

update public.tarif_payroll
set nilai = nilai || jsonb_build_object(
    'jhtPemberiKerjaPersen', 3.7,
    'jpPemberiKerjaPersen', 2,
    'kesehatanPemberiKerjaPersen', 4,
    'jkkPersen', 1.27,
    'jkmPersen', 0.3
)
where jenis = 'bpjs';

insert into public.akun (id, nomor, nama, peran) values
    ('f0060000-0000-4000-8000-000000000021', '213', 'Utang BPJS pemberi kerja', 'utang_bpjs_pemberi_kerja'),
    ('f0060000-0000-4000-8000-000000000022', '604', 'Beban BPJS pemberi kerja', 'beban_bpjs_pemberi_kerja')
on conflict do nothing;

alter table public.komponen_gaji
    drop constraint if exists ck_komponen_gaji_jenis;
alter table public.komponen_gaji
    add constraint ck_komponen_gaji_jenis
    check (jenis in ('tambah', 'kurang', 'pemberi_kerja'));

alter table public.komponen_gaji
    drop constraint if exists ck_komponen_gaji_kode;
alter table public.komponen_gaji
    add constraint ck_komponen_gaji_kode
    check (kode in (
        'GAJI_POKOK', 'TUNJANGAN_TETAP', 'TUNJANGAN_KEHADIRAN', 'LEMBUR',
        'POTONGAN_KETIDAKHADIRAN', 'BPJS_JHT', 'BPJS_JP', 'BPJS_KESEHATAN',
        'PPH21', 'BPJS_JHT_PEMBERI_KERJA', 'BPJS_JP_PEMBERI_KERJA',
        'BPJS_KESEHATAN_PEMBERI_KERJA', 'BPJS_JKK', 'BPJS_JKM'
    ));
