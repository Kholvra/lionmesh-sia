create table public.presensi_perbaikan (
    id uuid primary key default gen_random_uuid(),
    presensi_id uuid not null references public.presensi (id),
    alasan text not null,
    kehadiran_lama text not null,
    jam_masuk_lama time,
    jam_pulang_lama time,
    actor_id uuid not null references auth.users (id),
    created_at timestamptz not null default now(),
    constraint ck_presensi_perbaikan_alasan check (alasan ~ '[^[:space:]]')
);

create index idx_presensi_perbaikan_presensi_id on public.presensi_perbaikan (presensi_id);

create trigger trg_presensi_perbaikan_append_only
before update or delete on public.presensi_perbaikan
for each row execute function public.trg_gj002_append_only();

alter table public.presensi_perbaikan enable row level security;
revoke all on public.presensi_perbaikan from public, anon, authenticated;
grant select on public.presensi_perbaikan to authenticated;
create policy "HR baca perbaikan presensi" on public.presensi_perbaikan
    for select to authenticated using ((select public.current_peran()) = 'HR');

create or replace function public.perbaiki_presensi(
    p_presensi_id uuid,
    p_kehadiran text,
    p_jam_masuk time,
    p_jam_pulang time,
    p_alasan text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
    v_actor uuid := auth.uid();
    v_periode_dokumen_id uuid;
begin
    perform public.gj_assert_peran('HR');
    if p_alasan is null or p_alasan !~ '[^[:space:]]' then
        raise exception 'Alasan perbaikan wajib diisi.';
    end if;

    -- Lock the period before the entry, in the same order as recap validation.
    select pg.dokumen_id into v_periode_dokumen_id
    from public.presensi p
    join public.periode_gaji pg on p.tanggal between pg.tanggal_mulai and pg.tanggal_selesai
    where p.id = p_presensi_id
    for update of pg;
    perform 1 from public.dokumen where id = v_periode_dokumen_id for share;

    select p.*, d.status into v
    from public.presensi p join public.dokumen d on d.id = p.dokumen_id
    where p.id = p_presensi_id
    for update of p for share of d;
    if not found then
        raise exception 'Presensi tidak ditemukan.';
    end if;
    if v.status <> 'MENUNGGU_VALIDASI_SUPERVISOR' then
        raise exception 'Presensi hanya bisa diperbaiki selama periode Terbuka dan belum tervalidasi.';
    end if;
    perform public.gj_assert_periode_terbuka(v.tanggal);

    if p_kehadiran is null or p_kehadiran not in ('HADIR', 'IZIN', 'SAKIT', 'ALPHA', 'CUTI') then
        raise exception 'Pilih kehadiran.';
    end if;
    if p_kehadiran = 'HADIR' then
        if p_jam_masuk is null then
            raise exception 'Jam masuk wajib diisi untuk Hadir.';
        end if;
        if p_jam_pulang is null then
            raise exception 'Jam pulang wajib diisi untuk Hadir.';
        end if;
        if p_jam_pulang <= p_jam_masuk then
            raise exception 'Jam pulang harus setelah jam masuk (%).', to_char(p_jam_masuk, 'HH24:MI');
        end if;
    end if;

    insert into public.presensi_perbaikan (presensi_id, alasan, kehadiran_lama, jam_masuk_lama, jam_pulang_lama, actor_id)
    values (v.id, btrim(p_alasan), v.kehadiran, v.jam_masuk, v.jam_pulang, v_actor);
    update public.presensi
    set kehadiran = p_kehadiran,
        jam_masuk = case when p_kehadiran = 'HADIR' then p_jam_masuk end,
        jam_pulang = case when p_kehadiran = 'HADIR' then p_jam_pulang end,
        updated_by = v_actor,
        updated_at = now()
    where id = v.id;
end;
$$;

revoke all on function public.perbaiki_presensi(uuid, text, time, time, text) from public, anon;
grant execute on function public.perbaiki_presensi(uuid, text, time, time, text) to authenticated;

create or replace view public.riwayat_penggajian
with (security_barrier = true)
as
select r.id, r.dokumen_id, r.status_asal as dari, r.status_tujuan as ke, r.alasan,
       coalesce(pr.display_name, 'Sistem') as oleh, r.created_at as pada
from public.riwayat_status r
left join public.profiles pr on pr.id = r.actor_id
where r.tipe_dokumen = 'PERIODE_GAJI' and public.current_peran() is not null
   or r.dokumen_id in (select dokumen_id from public.presensi_aman)
   or r.dokumen_id in (select dokumen_id from public.lembur_aman)
union all
select k.id, p.dokumen_id, d.status, d.status,
       'Koreksi periode tertutup: ' || k.alasan,
       coalesce(pr.display_name, 'HR'), k.created_at
from public.presensi_koreksi k
join public.presensi p on p.id = k.presensi_id
join public.dokumen d on d.id = p.dokumen_id
left join public.profiles pr on pr.id = k.actor_id
where p.dokumen_id in (select dokumen_id from public.presensi_aman)
union all
select v.id, pg.dokumen_id, 'REKAP', 'REKAP',
       'Departemen ' || dp.nama || ' tervalidasi',
       coalesce(pr.display_name, 'Supervisor Lapangan'), v.created_at
from public.validasi_departemen_periode v
join public.periode_gaji pg on pg.id = v.periode_gaji_id
join public.departemen dp on dp.id = v.departemen_id
left join public.profiles pr on pr.id = v.created_by
where public.current_peran() is not null
union all
select b.id, l.dokumen_id, d.status, d.status,
       'Diperbaiki HR: ' || b.alasan,
       coalesce(pr.display_name, 'HR'), b.created_at
from public.lembur_perbaikan b
join public.lembur l on l.id = b.lembur_id
join public.dokumen d on d.id = l.dokumen_id
left join public.profiles pr on pr.id = b.actor_id
where l.dokumen_id in (select dokumen_id from public.lembur_aman)
union all
select b.id, p.dokumen_id, d.status, d.status,
       'Diperbaiki HR: ' || b.alasan,
       coalesce(pr.display_name, 'HR'), b.created_at
from public.presensi_perbaikan b
join public.presensi p on p.id = b.presensi_id
join public.dokumen d on d.id = p.dokumen_id
left join public.profiles pr on pr.id = b.actor_id
where p.dokumen_id in (select dokumen_id from public.presensi_aman)
union all
select g.id, pg.dokumen_id, d.status, d.status, g.keterangan,
       coalesce(pr.display_name, 'HR'), g.created_at
from public.draft_payroll_log g
join public.periode_gaji pg on pg.id = g.periode_gaji_id
join public.dokumen d on d.id = pg.dokumen_id
left join public.profiles pr on pr.id = g.actor_id
where g.aksi = 'HITUNG_ULANG' and public.current_peran() is not null
   or g.aksi = 'KOREKSI' and public.current_peran() in ('HR', 'Accounting');
