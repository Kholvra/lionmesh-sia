-- ISSUE-06: tutup tahun menutup seluruh akun nominal dari konfigurasi peran.
--
-- Sebelumnya daftar akun nominal ditulis tetap di fungsi, sehingga 603
-- (selisih pembulatan) dan 703 (kerugian produksi abnormal) tidak pernah
-- ditutup ke laba ditahan. Daftar sekarang dibaca dari akun_penutup.

create table if not exists public.akun_penutup (
    peran text primary key,
    created_at timestamptz not null default now()
);

-- 603 belum ada di seed COA; sediakan dari migrasi agar lingkungan tanpa
-- seed demo tetap dapat menjurnal selisih pembulatan. 703 tetap dari seed.
insert into public.akun (id, nomor, nama, peran) values
    ('f0060000-0000-4000-8000-000000000018', '603', 'Selisih pembulatan', 'selisih_pembulatan')
on conflict do nothing;

insert into public.akun_penutup (peran) values
    ('penjualan'),
    ('hpp'),
    ('tenaga_kerja_langsung'),
    ('overhead_pabrik'),
    ('beban_gaji_admin'),
    ('selisih_pembulatan'),
    ('kerugian_produksi_abnormal')
on conflict (peran) do nothing;

alter table public.akun_penutup enable row level security;
revoke all on public.akun_penutup from public, anon, authenticated;
grant select on public.akun_penutup to authenticated;
grant all on public.akun_penutup to service_role;

drop policy if exists akun_penutup_baca on public.akun_penutup;
create policy akun_penutup_baca on public.akun_penutup
for select to authenticated using (true);

create or replace function public.tutup_buku_tahunan(
    p_tahun integer,
    p_actor_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_actor uuid;
    v_sekarang timestamptz := now();
    v_info record;
    v_bulan integer;
    v_tahun public.tahun_buku%rowtype;
    v_baris jsonb;
    v_total_debit numeric(18,2);
    v_total_kredit numeric(18,2);
    v_hasil jsonb;
    v_jurnal_id text;
    v_hasil_debit text;
    v_hasil_kredit text;
begin
    v_actor := public.c010_validasi_aktor(p_actor_id);

    if not exists (select 1 from public.akun_penutup) then
        raise exception 'Konfigurasi akun penutup kosong.';
    end if;

    if p_tahun is null or p_tahun < 2000 or p_tahun > 9999 then
        raise exception 'Tahun buku tidak valid.';
    end if;

    perform public.c010_cek_tahun_sebelumnya(p_tahun);

    select * into v_tahun
    from public.tahun_buku
    where tahun = p_tahun
    for update;

    if not found then
        insert into public.tahun_buku (
            tahun, status, created_by, updated_by
        ) values (
            p_tahun, 'terbuka', v_actor, v_actor
        )
        on conflict (tahun) do nothing
        returning * into v_tahun;

        if v_tahun.id is not null then
            insert into public.tahun_buku_riwayat_status (
                tahun_buku_id, aksi, status_lama, status_baru, actor_id
            ) values (
                v_tahun.id, 'BUAT', null, 'terbuka', v_actor
            );
        else
            select * into v_tahun
            from public.tahun_buku
            where tahun = p_tahun
            for update;
        end if;
    end if;

    if v_tahun.status = 'ditutup' then
        raise exception 'Tahun buku % sudah ditutup.', p_tahun;
    end if;

    for v_bulan in 1..11 loop
        select * into v_info
        from public.c010_siapkan_bulan(p_tahun, v_bulan, v_actor);

        if v_info.status = 'buka' and not v_info.dibuat then
            raise exception 'Periode % % belum ditutup; tutup buku tahunan % ditolak.',
                public.nama_bulan_akuntansi(v_bulan), p_tahun, p_tahun;
        end if;

        if v_info.status = 'buka' and v_info.dibuat then
            perform public.c010_kunci_bulan(p_tahun, v_bulan, v_actor, v_sekarang);
        end if;
    end loop;

    -- Desember harus masih buka; baris ini juga mengunci Desember sebelum
    -- saldo dibaca, sehingga posting Desember yang bersamaan ikut menunggu.
    select * into v_info
    from public.c010_siapkan_bulan(p_tahun, 12, v_actor);

    if v_info.status = 'kunci' then
        raise exception 'Desember % sudah ditutup; tutup buku tahunan tidak bisa membuat jurnal penutup.',
            p_tahun;
    end if;

    for v_bulan in 1..12 loop
        perform public.c010_cek_setengah_posting(p_tahun, v_bulan);
    end loop;
    perform public.c010_cek_neraca_saldo(p_tahun, 12);

    select
        coalesce(sum(case when x.neto < 0 then -x.neto else 0 end), 0),
        coalesce(sum(case when x.neto > 0 then x.neto else 0 end), 0),
        coalesce(
            jsonb_agg(
                case
                    when x.neto > 0 then jsonb_build_object(
                        'akun_peran', x.peran,
                        'debit', '0.00',
                        'kredit', x.neto::text
                    )
                    else jsonb_build_object(
                        'akun_peran', x.peran,
                        'debit', (-x.neto)::text,
                        'kredit', '0.00'
                    )
                end
                order by x.peran
            ),
            '[]'::jsonb
        )
    into v_total_debit, v_total_kredit, v_baris
    from (
        select a.peran, sum(d.debit) - sum(d.kredit) as neto
        from public.detail_jurnal d
        join public.jurnal j on j.id = d.jurnal_id
        join public.akun a on a.id = d.akun_id
        where j.tanggal >= make_timestamptz(
                p_tahun, 1, 1, 0, 0, 0, 'Asia/Jakarta'
            )
          and j.tanggal < make_timestamptz(
                p_tahun + 1, 1, 1, 0, 0, 0, 'Asia/Jakarta'
            )
          and a.peran in (select peran from public.akun_penutup)
        group by a.peran
        having sum(d.debit) - sum(d.kredit) <> 0
    ) x;

    if v_total_debit > v_total_kredit then
        v_baris := v_baris || jsonb_build_array(jsonb_build_object(
            'akun_peran', 'laba_ditahan',
            'debit', '0.00',
            'kredit', (v_total_debit - v_total_kredit)::text
        ));
    elsif v_total_kredit > v_total_debit then
        v_baris := v_baris || jsonb_build_array(jsonb_build_object(
            'akun_peran', 'laba_ditahan',
            'debit', (v_total_kredit - v_total_debit)::text,
            'kredit', '0.00'
        ));
    end if;

    if jsonb_array_length(v_baris) >= 2 then
        v_hasil := public.post_journal(
            make_timestamptz(p_tahun, 12, 31, 23, 59, 59, 'Asia/Jakarta'),
            'TUTUP_BUKU',
            v_tahun.id,
            'TUTUP-BUKU/' || p_tahun::text,
            'TUTUP_BUKU_' || p_tahun::text,
            v_baris,
            'IDR',
            v_actor,
            null
        );

        if v_hasil is null then
            raise exception 'Jurnal penutup gagal dibuat.';
        end if;

        v_jurnal_id := v_hasil->>'jurnal_id';
        v_hasil_debit := v_hasil->>'total_debit';
        v_hasil_kredit := v_hasil->>'total_kredit';
    end if;

    perform public.c010_kunci_bulan(p_tahun, 12, v_actor, v_sekarang);

    update public.tahun_buku
    set status = 'ditutup',
        ditutup_at = v_sekarang,
        ditutup_oleh = v_actor,
        updated_by = v_actor,
        updated_at = v_sekarang
    where id = v_tahun.id;

    insert into public.tahun_buku_riwayat_status (
        tahun_buku_id, aksi, status_lama, status_baru, actor_id
    ) values (
        v_tahun.id, 'TUTUP_TAHUN', 'terbuka', 'ditutup', v_actor
    );

    return jsonb_build_object(
        'tahun', p_tahun,
        'status', 'ditutup',
        'jurnal_id', v_jurnal_id,
        'total_debit', v_hasil_debit,
        'total_kredit', v_hasil_kredit
    );
end;
$$;
