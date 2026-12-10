-- GJ-003: validasi rekap per periode, bukan per departemen (D-79).
--
-- Satu Supervisor Lapangan memvalidasi atau mengembalikan rekap seluruh
-- periode. Penugasan departemen.supervisor_id tidak lagi membatasi rekap:
-- setiap Supervisor Lapangan membaca semua karyawan, tetap tanpa NIK.
-- Keputusan validasi tercatat sebagai perpindahan status periode
-- (riwayat_status); validasi_departemen_periode tidak ditulis lagi dan hanya
-- menyimpan jejak putaran lama.

-- Semua departemen bagi Supervisor Lapangan. Nama fungsi dipertahankan karena
-- view karyawan_rekap, presensi_aman, dan lembur_aman memakainya.
create or replace function public.gj_departemen_supervisor()
returns setof uuid
language sql
security definer
stable
set search_path = public
as $$
    select id from public.departemen
    where public.current_peran() = 'Supervisor Lapangan';
$$;

drop function public.validasi_departemen(uuid, uuid);
drop function public.kembalikan_rekap(uuid, uuid, text);

-- AC-02, AC-09: Supervisor Lapangan, bukan pencatat entri mana pun di periode.
create function public.validasi_periode(p_periode_gaji_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
    v_actor uuid := auth.uid();
    v_dok record;
begin
    perform public.gj_assert_peran('Supervisor Lapangan');

    select p.*, d.status, d.versi into v
    from public.periode_gaji p join public.dokumen d on d.id = p.dokumen_id
    where p.id = p_periode_gaji_id
    for update of p;
    if not found then
        raise exception 'Periode tidak ditemukan.';
    end if;
    if v.status <> 'REKAP' then
        raise exception 'Validasi hanya untuk periode berstatus Rekap.';
    end if;
    if exists (
        select 1 from public.presensi pr
        where pr.created_by = v_actor and pr.tanggal between v.tanggal_mulai and v.tanggal_selesai
        union all
        select 1 from public.lembur l
        where l.created_by = v_actor and l.tanggal between v.tanggal_mulai and v.tanggal_selesai
    ) then
        raise exception 'Validasi ditolak: pencatat presensi tidak boleh memvalidasi presensi yang dicatatnya sendiri.' using errcode = '42501';
    end if;

    -- Semua entri periode yang masih menunggu menjadi tervalidasi.
    for v_dok in
        select d.id, d.versi from public.presensi pr
        join public.dokumen d on d.id = pr.dokumen_id
        where d.status = 'MENUNGGU_VALIDASI_SUPERVISOR'
          and pr.tanggal between v.tanggal_mulai and v.tanggal_selesai
        union all
        select d.id, d.versi from public.lembur l
        join public.dokumen d on d.id = l.dokumen_id
        where d.status = 'MENUNGGU_VALIDASI_SUPERVISOR'
          and l.tanggal between v.tanggal_mulai and v.tanggal_selesai
    loop
        perform public.pindah_status_dokumen(v_dok.id, v_dok.versi, 'TERVALIDASI', 'VALIDASI', v_actor);
    end loop;

    perform public.pindah_status_dokumen(v.dokumen_id, v.versi, 'TERVALIDASI', 'VALIDASI', v_actor, 'Rekap periode tervalidasi');
end;
$$;

-- AC-03: rekap seluruh periode kembali ke HR dengan alasan; putaran naik.
create function public.kembalikan_rekap(p_periode_gaji_id uuid, p_alasan text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v record;
begin
    perform public.gj_assert_peran('Supervisor Lapangan');
    if p_alasan is null or length(btrim(p_alasan)) = 0 then
        raise exception 'Alasan pengembalian wajib diisi.';
    end if;
    select p.*, d.status, d.versi into v
    from public.periode_gaji p join public.dokumen d on d.id = p.dokumen_id
    where p.id = p_periode_gaji_id
    for update of p;
    if not found or v.status <> 'REKAP' then
        raise exception 'Pengembalian hanya untuk periode berstatus Rekap.';
    end if;

    perform public.pindah_status_dokumen(
        v.dokumen_id, v.versi, 'TERBUKA', 'REVISI', auth.uid(),
        'Dikembalikan: ' || btrim(p_alasan)
    );
    update public.periode_gaji
    set putaran_rekap = putaran_rekap + 1, updated_by = auth.uid(), updated_at = now()
    where id = v.id;
end;
$$;

revoke all on function public.validasi_periode(uuid) from public, anon;
revoke all on function public.kembalikan_rekap(uuid, text) from public, anon;
grant execute on function public.validasi_periode(uuid) to authenticated;
grant execute on function public.kembalikan_rekap(uuid, text) to authenticated;
