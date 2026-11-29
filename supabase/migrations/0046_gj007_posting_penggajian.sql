-- GJ-007: registered journal sources and the atomic accrual transition.
-- `post_journal` rejects unknown source codes, and PostgREST cannot span two
-- RPCs in one transaction; the wrapper therefore approves and posts inside a
-- single database transaction (D-43, POST-01). It never bypasses the existing
-- role checks: gj_assert_peran/setujui_payroll/post_journal each validate the
-- actor again. Idempotent source inserts; fresh databases and upgrades agree.

insert into public.jenis_sumber_jurnal (kode, nama, peran_berhak)
values
    ('PAYROLL_GAJI', 'Akrual gaji payroll', array['Direksi', 'Accounting']),
    ('PEMBAYARAN_GAJI', 'Pembayaran gaji karyawan', array['Finance', 'Accounting'])
on conflict (kode) do nothing;

create or replace function public.gj007_akrual_payroll(
    p_periode_gaji_id uuid,
    p_catatan text,
    p_baris jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_periode record;
    v_hasil jsonb;
begin
    perform public.gj_assert_peran('Direksi');

    select id, nomor, tanggal_selesai into v_periode
    from public.periode_gaji_status
    where id = p_periode_gaji_id;

    if not found then
        raise exception 'Draft payroll tidak ditemukan.';
    end if;

    if exists (
        select 1 from public.jurnal
        where sumber_tipe = 'PAYROLL_GAJI' and sumber_id = p_periode_gaji_id
    ) then
        raise exception 'Jurnal akrual payroll untuk periode ini sudah ada.';
    end if;

    -- Both calls share this transaction: a rejected journal rolls back approval.
    perform public.setujui_payroll(p_periode_gaji_id, p_catatan);

    v_hasil := public.post_journal(
        (v_periode.tanggal_selesai::timestamp at time zone 'Asia/Jakarta'),
        'PAYROLL_GAJI',
        p_periode_gaji_id,
        coalesce(v_periode.nomor, p_periode_gaji_id::text),
        'SETUJUI_PAYROLL',
        p_baris,
        'IDR',
        auth.uid(),
        null
    );
    return v_hasil;
end;
$$;

revoke all on function public.gj007_akrual_payroll(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.gj007_akrual_payroll(uuid, text, jsonb) to authenticated;
