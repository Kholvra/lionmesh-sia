-- ISSUE-07: batas penerimaan barang jadi dihitung per WO, bukan per attempt.
--
-- Sebelumnya v_lulus hanya berisi unit lulus dari keputusan QC yang kuncinya
-- dipakai. Pada SPK multi-attempt, unit baik attempt sebelumnya tidak pernah
-- masuk stok. Fungsi ini menjumlahkan seluruh qty_lulus QC untuk WO.

create or replace function public.k10_terima_barang_jadi(
    p_aktor_id uuid,
    p_wo_id uuid,
    p_gudang_id uuid,
    p_qty numeric,
    p_tanggal timestamptz,
    p_kunci_qc text,
    p_kunci_idempotensi text,
    p_keterangan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['Gudang']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'TERIMA_BARANG_JADI');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_qc jsonb;
    v_nilai_per_unit numeric(18,2);
    v_total_biaya numeric(18,2);
    v_lulus numeric(18,4);
    v_diterima numeric(18,4);
    v_mutasi jsonb;
    v_mutasi_id uuid;
    v_nilai numeric(18,2);
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_transisi jsonb;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_spk is null or v_spk->>'status' <> 'QC_PASSED' then
        raise exception 'Barang jadi hanya diterima dari SPK berstatus QC_PASSED.';
    end if;
    select hasil into v_qc
    from public.k10_idempotensi
    where kunci = p_kunci_qc and operasi = 'CATAT_QC';
    if v_qc is null or v_qc->>'keputusan' <> 'QC_PASSED' then
        raise exception 'Keputusan QC lulus tidak ditemukan untuk kunci ini.';
    end if;
    if (v_qc->>'wo_id') <> p_wo_id::text then
        raise exception 'Keputusan QC bukan milik SPK ini.';
    end if;
    -- Batas penerimaan dihitung dari seluruh unit lulus QC pada WO ini,
    -- bukan hanya attempt yang kuncinya dipakai untuk penerimaan ini.
    select coalesce(sum((i.hasil->>'qty_lulus')::numeric(18,4)), 0)
    into v_lulus
    from public.k10_idempotensi i
    where i.operasi = 'CATAT_QC'
      and i.hasil->>'wo_id' = p_wo_id::text;

    -- Nilai per unit juga per WO: sisa biaya setelah kerugian abnormal
    -- dibagi seluruh unit lulus, bukan unit lulus attempt terakhir.
    select coalesce(sum(case
        when e.jenis = 'KERUGIAN' then -e.nominal
        when e.jenis = 'PENYESUAIAN_HPP'
             and e.sumber_tipe = 'PEMAKAIAN_BAHAN' then -e.nominal
        else e.nominal
    end), 0)
    into v_total_biaya
    from public.biaya_produksi_event e
    where e.wo_id = p_wo_id;

    v_nilai_per_unit := case
        when v_lulus > 0 then
            round(greatest(0::numeric, v_total_biaya) / v_lulus, 0)::numeric(18,2)
        else 0::numeric(18,2)
    end;

    select coalesce(sum(m.qty), 0) into v_diterima
    from public.mutasi_stok m
    where m.sumber_tipe = 'PENERIMAAN_BARANG_JADI'
      and m.sumber_id in (
          select public.k10_uuid_dari_kunci(i.kunci)
          from public.k10_idempotensi i
          where i.operasi = 'TERIMA_BARANG_JADI'
            and i.hasil->>'wo_id' = p_wo_id::text
      );
    if p_qty is null or p_qty <= 0 or v_diterima + p_qty::numeric(18,4) > v_lulus then
        raise exception 'Jumlah diterima melebihi jumlah lulus QC yang tersisa.';
    end if;

    v_mutasi := public.catat_mutasi_stok(
        (select produk_id from public.perintah_produksi where dokumen_id = p_wo_id),
        p_gudang_id, p_tanggal, 'MASUK', p_qty::numeric(18,4),
        v_nilai_per_unit, 'PENERIMAAN_BARANG_JADI',
        public.k10_uuid_dari_kunci(p_kunci_idempotensi), p_keterangan, v_aktor
    );
    v_mutasi_id := (v_mutasi->>'mutasi_id')::uuid;
    v_nilai := (v_mutasi->>'nilai')::numeric(18,2);

    v_jurnal := public.k10_jurnal(
        p_tanggal, 'PENERIMAAN_BARANG_JADI', v_mutasi_id, v_spk->>'nomor',
        'Barang jadi diterima ' || (v_spk->>'nomor'),
        'persediaan_barang_jadi', 'barang_dalam_proses', v_nilai, v_aktor
    );
    v_jurnal_id := (v_jurnal->>'jurnal_id')::uuid;

    if v_diterima + p_qty::numeric(18,4) = v_lulus then
        v_transisi := public.k10_pindah_spk(p_wo_id, null, 'SELESAI', 'SELESAI', v_aktor, null);
    end if;

    v_hasil := jsonb_build_object(
        'mutasi_id', v_mutasi_id,
        'nilai', v_nilai::text,
        'jurnal_id', v_jurnal_id,
        'dokumen', case when v_transisi is null then null::jsonb else v_transisi->'dokumen' end,
        'riwayat_id', case when v_transisi is null then null::jsonb else v_transisi->'riwayat_id' end,
        'wo_id', p_wo_id
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'TERIMA_BARANG_JADI', v_hasil);
    return v_hasil;
end;
$$;
