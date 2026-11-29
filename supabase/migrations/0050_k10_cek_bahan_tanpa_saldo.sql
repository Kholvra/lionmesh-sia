-- Hotfix: k10_cek_bahan_spk (0048) returned BAHAN_CUKUP when a component
-- had NO saldo_stok row. 'select coalesce(ss.qty,0) into' with zero rows
-- leaves v_tersedia NULL (coalesce never runs), so need > NULL is never true.
-- Scalar-subquery form guarantees 0. Forward-only; 0048 untouched.

create or replace function public.k10_cek_bahan_spk(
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
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['Gudang']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'CEK_BAHAN_SPK');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_wo public.perintah_produksi;
    v_baris record;
    v_komponen jsonb := '[]'::jsonb;
    v_kebutuhan numeric(18,4);
    v_tersedia numeric(18,4);
    v_dijanjikan numeric(18,4);
    v_sisa numeric(18,4);
    v_kurang boolean := false;
    v_status text;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_spk is null then
        raise exception 'Perintah produksi tidak ditemukan.';
    end if;
    if v_spk->>'status' <> 'DIRENCANAKAN' then
        raise exception 'Cek ketersediaan hanya bisa dijalankan saat perintah berstatus DIRENCANAKAN.';
    end if;
    select * into v_wo from public.perintah_produksi where dokumen_id = p_wo_id;

    for v_baris in
        select pk.komponen_produk_id, pk.qty_per_unit, bv.toleransi_scrap
        from public.produk_komponen pk
        join public.bom_versi bv on bv.id = pk.versi_id
        where pk.versi_id = v_wo.bom_versi_id
        order by pk.urutan, pk.id
    loop
        v_kebutuhan := ceil(
            v_wo.target_qty * v_baris.qty_per_unit *
            (1 + coalesce(v_baris.toleransi_scrap, 0) / 100)
        );
        select coalesce((select ss.qty from public.saldo_stok ss where ss.produk_id = v_baris.komponen_produk_id and ss.gudang_id = v_wo.gudang_id), 0) into v_tersedia;
        select coalesce(sum(ceil(
            lain.target_qty * pk2.qty_per_unit *
            (1 + coalesce(bv2.toleransi_scrap, 0) / 100)
        )), 0) into v_dijanjikan
        from public.perintah_produksi lain
        join public.dokumen d on d.id = lain.dokumen_id
            and d.status in ('BAHAN_CUKUP', 'BAHAN_SIAP')
        join public.produk_komponen pk2 on pk2.versi_id = lain.bom_versi_id
            and pk2.komponen_produk_id = v_baris.komponen_produk_id
        join public.bom_versi bv2 on bv2.id = pk2.versi_id
        where lain.dokumen_id <> p_wo_id and lain.gudang_id = v_wo.gudang_id;
        v_sisa := v_tersedia - v_dijanjikan;
        if v_kebutuhan > v_sisa then
            v_kurang := true;
        end if;
        v_komponen := v_komponen || jsonb_build_object(
            'produk_id', v_baris.komponen_produk_id,
            'kebutuhan', v_kebutuhan::text,
            'tersedia', v_sisa::text,
            'selisih', greatest(0::numeric, v_kebutuhan - v_sisa)::text
        );
    end loop;

    if not v_kurang and jsonb_array_length(v_komponen) = 0 then
        raise exception 'Perintah ini tidak membutuhkan bahan baru; permintaan tidak dibuat.';
    end if;

    perform public.k10_pindah_spk(p_wo_id, null, 'CEK_BAHAN', 'CEK_BAHAN', v_aktor, null);
    v_status := case when v_kurang then 'BAHAN_KURANG' else 'BAHAN_CUKUP' end;
    perform public.k10_pindah_spk(p_wo_id, null, v_status, 'CEK_BAHAN', v_aktor, null);

    v_hasil := jsonb_build_object(
        'wo_id', p_wo_id,
        'status', v_status,
        'bahan_kurang', v_kurang,
        'komponen', v_komponen
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'CEK_BAHAN_SPK', v_hasil);
    return v_hasil;
end;
$$;
