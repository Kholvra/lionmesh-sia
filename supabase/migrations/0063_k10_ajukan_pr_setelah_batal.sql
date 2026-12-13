-- A cancelled or rejected request must not be replayed as a success.
-- Keep replay for active requests (duplicate submit stays idempotent), but let
-- the same idempotency key start a new attempt after the document is terminal.
create or replace function public.k10_ajukan_permintaan_bahan(
    p_aktor_id uuid,
    p_wo_id uuid,
    p_gudang_id uuid,
    p_tanggal_butuh date,
    p_baris jsonb,
    p_kunci_idempotensi text,
    p_keterangan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['Produksi', 'Gudang']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'AJUKAN_PR_BAHAN');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_status text;
    v_pr jsonb;
begin
    if v_hasil is not null then
        select d.status into v_status
        from public.permintaan_pembelian pp
        join public.dokumen d on d.id = pp.dokumen_id
        where pp.dokumen_id = (v_hasil->>'permintaan_id')::uuid;

        if v_status is not null and v_status not in ('DIBATALKAN', 'DITOLAK') then
            return v_hasil;
        end if;

        delete from public.k10_idempotensi
        where kunci = p_kunci_idempotensi
          and operasi = 'AJUKAN_PR_BAHAN';
    end if;

    if v_spk is null or v_spk->>'status' <> 'BAHAN_KURANG' then
        raise exception 'Permintaan bahan hanya bisa dibuat dari SPK berstatus BAHAN_KURANG.';
    end if;

    v_pr := public.ajukan_pr(
        v_aktor, p_gudang_id, p_tanggal_butuh, p_baris,
        p_keterangan, p_wo_id, p_tanggal_butuh
    );

    v_hasil := jsonb_build_object(
        'permintaan_id', v_pr->>'permintaan_id',
        'wo_id', p_wo_id,
        'nomor', v_pr->'dokumen'->>'nomor',
        'status', v_pr->'dokumen'->>'status'
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'AJUKAN_PR_BAHAN', v_hasil);
    return v_hasil;
end;
$$;
