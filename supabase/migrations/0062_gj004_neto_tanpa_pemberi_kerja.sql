-- ISSUE-22 regresi: gaji bersih tidak boleh dikurangi BPJS pemberi kerja.
--
-- Migrasi 0059 menambah jenis komponen `pemberi_kerja`, tetapi tiga rumus neto
-- dari 0019/0021 masih memakai "tambah positif, selain itu negatif". Akibatnya
-- kontribusi pemberi kerja ikut dipotong dari gaji karyawan: kartu neto,
-- daftar gaji bersih, dan nominal transfer (gj006_neto) menjadi terlalu kecil,
-- sedangkan jurnal akrual (dihitung di aplikasi) sudah benar.
--
-- Neto = tambah − kurang. Komponen pemberi kerja adalah beban perusahaan, bukan
-- potongan karyawan, sehingga bernilai nol di semua rumus neto dan selisih.

create or replace view public.gaji_bersih
with (security_barrier = true)
as
select dp.periode_gaji_id, b.karyawan_id, b.nama, b.nik,
       (sum(case k.jenis when 'tambah' then k.nilai when 'kurang' then -k.nilai else 0 end))::text as neto
from public.baris_gaji b
join public.draft_payroll dp on dp.id = b.draft_payroll_id
join public.komponen_gaji k on k.baris_gaji_id = b.id
where public.current_peran() in ('HR', 'Accounting', 'Finance')
group by dp.periode_gaji_id, b.karyawan_id, b.nama, b.nik;

create or replace view public.ringkasan_payroll
with (security_barrier = true)
as
select dp.periode_gaji_id,
       count(distinct b.id)::int as jumlah_karyawan,
       (coalesce(sum(k.nilai) filter (where k.jenis = 'tambah'), 0))::text as total_tambah,
       (coalesce(sum(k.nilai) filter (where k.jenis = 'kurang'), 0))::text as total_kurang,
       (coalesce(sum(case k.jenis when 'tambah' then k.nilai when 'kurang' then -k.nilai else 0 end), 0))::text as total_neto,
       (round(coalesce(sum(case k.jenis
            when 'tambah' then k.nilai_mentah - k.nilai
            when 'kurang' then k.nilai - k.nilai_mentah
            else 0 end), 0), 2))::text as total_selisih
from public.draft_payroll dp
left join public.baris_gaji b on b.draft_payroll_id = dp.id
left join public.komponen_gaji k on k.baris_gaji_id = b.id
where public.current_peran() in ('HR', 'Accounting', 'Finance', 'Direksi')
group by dp.periode_gaji_id;

-- Nominal transfer per karyawan; sumber yang sama dengan view gaji_bersih.
create or replace function public.gj006_neto(p_periode_gaji_id uuid, p_karyawan_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
    select sum(case k.jenis when 'tambah' then k.nilai when 'kurang' then -k.nilai else 0 end)
    from public.komponen_gaji k
    join public.baris_gaji b on b.id = k.baris_gaji_id
    join public.draft_payroll dp on dp.id = b.draft_payroll_id
    where dp.periode_gaji_id = p_periode_gaji_id and b.karyawan_id = p_karyawan_id;
$$;
