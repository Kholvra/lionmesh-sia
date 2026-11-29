-- Forward-only follow-up to 0048: a PENYESUAIAN_HPP event sourced from
-- PERINTAH_PRODUKSI is only the balancing journal that moves residual WIP to
-- barang jadi. Its cost is already present in the BAHAN/TKL/OVERHEAD events,
-- so counting it again makes a repeated HPP calculation drift 12800 → 13300.
-- 0048 is already applied; replace the function again without editing it.

create or replace function public.k10_hitung_hpp_final(
    p_aktor_id uuid,
    p_wo_id uuid,
    p_kunci_idempotensi text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['Accounting']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'HPP_FINAL');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_lulus numeric(18,4);
    v_total_hpp numeric(18,2);
    v_sisa numeric(18,2);
    v_hpp_per_unit numeric(18,2);
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_event_id uuid;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_spk is null or v_spk->>'status' <> 'SELESAI' then
        raise exception 'HPP final hanya dihitung untuk SPK berstatus SELESAI.';
    end if;

    select coalesce(sum(qc.qty_lulus), 0) into v_lulus
    from public.quality_check qc
    join public.hasil_produksi h on h.id = qc.hasil_produksi_id
    where h.wo_id = p_wo_id;

    select coalesce(sum(case
        when e.jenis = 'KERUGIAN' then -e.nominal
        when e.jenis = 'PENYESUAIAN_HPP' and e.sumber_tipe = 'PEMAKAIAN_BAHAN' then -e.nominal
        when e.jenis = 'PENYESUAIAN_HPP' and e.sumber_tipe = 'PERINTAH_PRODUKSI' then 0
        else e.nominal
    end), 0) into v_total_hpp
    from public.biaya_produksi_event e where e.wo_id = p_wo_id;

    select coalesce(sum(d.debit - d.kredit), 0) into v_sisa
    from public.detail_jurnal d
    join public.akun a on a.id = d.akun_id and a.peran = 'barang_dalam_proses'
    where d.jurnal_id in (
        select distinct (u.jid #>> '{}')::uuid
        from public.k10_idempotensi i
        cross join lateral jsonb_array_elements(
            case
                when jsonb_typeof(i.hasil->'jurnal_ids') = 'array' then i.hasil->'jurnal_ids'
                when i.hasil ? 'jurnal_id' and i.hasil->'jurnal_id' <> 'null'::jsonb
                    then jsonb_build_array(i.hasil->'jurnal_id')
                else '[]'::jsonb
            end
        ) as u(jid)
        where i.hasil->>'wo_id' = p_wo_id::text
    );

    if v_sisa > 0 then
        v_jurnal := public.k10_jurnal(
            now(), 'PERINTAH_PRODUKSI', p_wo_id, v_spk->>'nomor',
            'Penyesuaian HPP final ' || (v_spk->>'nomor'),
            'hpp', 'barang_dalam_proses', v_sisa, v_aktor
        );
        v_jurnal_id := (v_jurnal->>'jurnal_id')::uuid;
        v_event_id := public.k10_event(
            p_wo_id, 'PENYESUAIAN_HPP', 'PERINTAH_PRODUKSI', p_wo_id,
            v_jurnal_id, v_sisa, now(), v_aktor, 'Penyesuaian HPP final'
        );
    end if;

    v_hpp_per_unit := case
        when coalesce(v_lulus, 0) > 0 then round(v_total_hpp / v_lulus, 2)::numeric(18,2)
        else 0::numeric(18,2)
    end;

    v_hasil := jsonb_build_object(
        'total_hpp', v_total_hpp::text,
        'qty_lulus', coalesce(v_lulus, 0)::text,
        'hpp_per_unit', v_hpp_per_unit::text,
        'jurnal_id', case when v_jurnal_id is null then null::jsonb else to_jsonb(v_jurnal_id) end,
        'event_id', case when v_event_id is null then null::jsonb else to_jsonb(v_event_id) end,
        'wo_id', p_wo_id
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'HPP_FINAL', v_hasil);
    return v_hasil;
end;
$$;
