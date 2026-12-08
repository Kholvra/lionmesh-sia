-- ISSUE-08: toleransi reject dan biaya per unit dihitung per WO.
--
-- Sebelumnya toleransi memakai qty diproses attempt saat ini, dan biaya per
-- unit memakai total biaya WO dibagi qty attempt itu. Pada SPK multi-attempt,
-- reject dan jurnal kerugian abnormal menjadi tidak sesuai D-51(e). Fungsi ini
-- memakai total diproses, total reject, dan total biaya WO; jurnal hanya
-- selisih kumulatif yang belum dibukukan.

create or replace function public.k10_catat_qc(
    p_aktor_id uuid,
    p_hasil_id uuid,
    p_wo_id uuid,
    p_qty_lulus numeric,
    p_qty_rework numeric,
    p_qty_reject numeric,
    p_kunci_idempotensi text,
    p_catatan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['QC']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'CATAT_QC');
    v_diproses numeric(18,4);
    v_pencatat uuid;
    v_lulus numeric(18,4) := coalesce(p_qty_lulus, 0)::numeric(18,4);
    v_rework numeric(18,4) := coalesce(p_qty_rework, 0)::numeric(18,4);
    v_reject numeric(18,4) := coalesce(p_qty_reject, 0)::numeric(18,4);
    v_keputusan text;
    v_toleransi numeric(18,4);
    v_total_biaya numeric(18,2);
    v_total_diproses numeric(18,4);
    v_total_lulus numeric(18,4);
    v_total_reject numeric(18,4);
    v_total_kerugian numeric(18,2);
    v_prior_kerugian numeric(18,2);
    v_biaya_per_unit numeric(18,4);
    v_kerugian numeric(18,2);
    v_nilai_per_unit_baik numeric(18,2);
    v_nomor text;
    v_qc_id uuid;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_transisi jsonb;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_lulus < 0 or v_rework < 0 or v_reject < 0 then
        raise exception 'Jumlah lulus, rework, dan reject tidak boleh negatif.';
    end if;
    select h.qty_diproses, h.created_by into v_diproses, v_pencatat
    from public.hasil_produksi h where h.id = p_hasil_id and h.wo_id = p_wo_id;
    if not found then
        raise exception 'Catatan hasil produksi tidak ditemukan untuk SPK ini.';
    end if;
    if v_pencatat = v_aktor then
        raise exception 'Pencatat hasil tidak boleh menjadi pemeriksa QC untuk hasil yang sama.';
    end if;
    if v_lulus + v_rework + v_reject <> v_diproses then
        raise exception 'Lulus, rework, dan reject harus sama dengan jumlah diproses.';
    end if;
    if exists (select 1 from public.quality_check where hasil_produksi_id = p_hasil_id) then
        raise exception 'Keputusan QC untuk hasil ini sudah tercatat.';
    end if;

    v_keputusan := case
        when v_rework > 0 then 'REWORK'
        when v_lulus = 0 then 'REJECTED'
        else 'QC_PASSED'
    end;

    select bv.toleransi_reject into v_toleransi
    from public.perintah_produksi pp
    join public.bom_versi bv on bv.id = pp.bom_versi_id
    where pp.dokumen_id = p_wo_id;
    -- Biaya per unit, toleransi, dan reject dihitung per WO (D-51e).
    select coalesce(sum(case
        when e.jenis = 'PENYESUAIAN_HPP'
             and e.sumber_tipe = 'PEMAKAIAN_BAHAN' then -e.nominal
        when e.jenis = 'KERUGIAN' then 0
        else e.nominal
    end), 0)
    into v_total_biaya
    from public.biaya_produksi_event e where e.wo_id = p_wo_id;

    select coalesce(sum(h.qty_diproses), 0)
    into v_total_diproses
    from public.hasil_produksi h where h.wo_id = p_wo_id;

    select coalesce(sum(q.qty_lulus), 0), coalesce(sum(q.qty_reject), 0)
    into v_total_lulus, v_total_reject
    from public.quality_check q where q.wo_id = p_wo_id;
    v_total_lulus := v_total_lulus + v_lulus;
    v_total_reject := v_total_reject + v_reject;

    select coalesce(sum(case
        when e.jenis = 'KERUGIAN' then e.nominal else 0
    end), 0)
    into v_prior_kerugian
    from public.biaya_produksi_event e where e.wo_id = p_wo_id;

    v_biaya_per_unit := case
        when v_total_diproses > 0 then round(v_total_biaya / v_total_diproses, 4)
        else 0
    end;
    -- Bila tidak ada unit lulus, tidak ada unit baik yang bisa menyerap
    -- porsi toleransi; seluruh biaya WO menjadi kerugian abnormal.
    v_total_kerugian := case
        when v_total_lulus = 0 then v_total_biaya
        else round(
            greatest(
                0::numeric,
                v_total_reject
                    - (coalesce(v_toleransi, 0) / 100) * v_total_diproses
            ) * v_biaya_per_unit,
            0
        )::numeric(18,2)
    end;
    v_kerugian := greatest(
        0::numeric,
        v_total_kerugian - v_prior_kerugian
    )::numeric(18,2);
    v_nilai_per_unit_baik := case
        when v_total_lulus > 0 then
            round(
                greatest(0::numeric, v_total_biaya - v_total_kerugian)
                / v_total_lulus,
                0
            )::numeric(18,2)
        else 0::numeric(18,2)
    end;

    if v_kerugian > 0 and not exists (
        select 1 from public.akun
        where peran = 'kerugian_produksi_abnormal' and aktif = true
    ) then
        raise exception 'Akun peran kerugian_produksi_abnormal belum tersedia di COA; jurnal kerugian produksi abnormal menunggu keputusan akun.';
    end if;

    insert into public.quality_check (
        hasil_produksi_id, wo_id, qty_lulus, qty_rework, qty_reject,
        keputusan, catatan, created_by, updated_by
    ) values (
        p_hasil_id, p_wo_id, v_lulus, v_rework, v_reject,
        v_keputusan, p_catatan, v_aktor, v_aktor
    ) returning id into v_qc_id;

    if v_kerugian > 0 then
        v_nomor := public.k10_spk(p_wo_id)->>'nomor';
        v_jurnal := public.k10_jurnal(
            now(), 'HASIL_PRODUKSI', p_hasil_id, v_nomor,
            'Kerugian produksi abnormal ' || v_nomor,
            'kerugian_produksi_abnormal', 'barang_dalam_proses',
            v_kerugian, v_aktor
        );
        v_jurnal_id := (v_jurnal->>'jurnal_id')::uuid;
        perform public.k10_event(
            p_wo_id, 'KERUGIAN', 'HASIL_PRODUKSI', p_hasil_id, v_jurnal_id,
            v_kerugian, now(), v_aktor, p_catatan
        );
    end if;

    v_transisi := public.k10_pindah_spk(p_wo_id, null, v_keputusan, 'QC', v_aktor, null);

    v_hasil := jsonb_build_object(
        'qc_id', v_qc_id,
        'keputusan', v_keputusan,
        'nilai_per_unit_baik', v_nilai_per_unit_baik::text,
        'kerugian_abnormal', v_kerugian::text,
        'qty_lulus', v_lulus::text,
        'jurnal_id', case when v_jurnal_id is null then null::jsonb else to_jsonb(v_jurnal_id) end,
        'dokumen', v_transisi->'dokumen',
        'riwayat_id', v_transisi->'riwayat_id',
        'wo_id', p_wo_id
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'CATAT_QC', v_hasil);
    return v_hasil;
end;
$$;
