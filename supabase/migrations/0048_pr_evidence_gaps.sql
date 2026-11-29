-- Forward-only fixes for the proven PR bugs found by the 2026-11-29 evidence
-- scripts. Applied migrations are not edited; each affected function is
-- replaced here with the same signature and its old grants.

-- ---------------------------------------------------------------------------
-- PR-004/005/006/007: mutasi_stok.qty for KELUAR is negative by convention,
-- but pengeluaran_bahan.qty_keluar and nilai_keluar are positive magnitudes
-- (ck_pengeluaran_bahan_qty / ck_pengeluaran_bahan_nilai_bulat, and the
-- pemakaian/konfirmasi checks). Copy the input quantity, not the mutasi row.
-- ---------------------------------------------------------------------------
create or replace function public.k10_keluarkan_bahan(
    p_aktor_id uuid,
    p_wo_id uuid,
    p_produk_id uuid,
    p_satuan_id uuid,
    p_gudang_id uuid,
    p_qty numeric,
    p_tanggal timestamptz,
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
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'KELUARKAN_BAHAN');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_nomor text;
    v_sudah_ada boolean;
    v_mutasi jsonb;
    v_mutasi_id uuid;
    v_harga numeric(18,4);
    v_nilai numeric(18,2);
    v_pengeluaran_id uuid;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_transisi jsonb;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_spk is null or v_spk->>'status' not in ('BAHAN_CUKUP', 'BAHAN_SIAP', 'REWORK') then
        raise exception 'Bahan hanya dikeluarkan untuk SPK BAHAN_CUKUP, BAHAN_SIAP, atau REWORK.';
    end if;
    if p_qty is null or p_qty <= 0 then
        raise exception 'Jumlah keluar harus lebih dari nol.';
    end if;
    if not exists (select 1 from public.satuan where id = p_satuan_id and aktif = true) then
        raise exception 'Satuan tidak ditemukan atau tidak aktif.';
    end if;

    v_nomor := v_spk->>'nomor';
    select exists (select 1 from public.pengeluaran_bahan where wo_id = p_wo_id)
    into v_sudah_ada;

    v_mutasi := public.catat_mutasi_stok(
        p_produk_id, p_gudang_id, p_tanggal, 'KELUAR', p_qty::numeric(18,4),
        null, 'PEMAKAIAN_BAHAN', public.k10_uuid_dari_kunci(p_kunci_idempotensi),
        p_keterangan, v_aktor
    );
    v_mutasi_id := (v_mutasi->>'mutasi_id')::uuid;
    v_harga := (v_mutasi->>'harga_satuan')::numeric(18,4);
    -- catat_mutasi_stok reports signed values; the WO note keeps magnitudes.
    v_nilai := abs((v_mutasi->>'nilai')::numeric(18,2));

    insert into public.pengeluaran_bahan (
        wo_id, produk_id, satuan_id, gudang_id, mutasi_stok_id,
        qty_keluar, harga_satuan, nilai_keluar, tanggal, keterangan,
        created_by, updated_by
    ) values (
        p_wo_id, p_produk_id, p_satuan_id, p_gudang_id, v_mutasi_id,
        p_qty::numeric(18,4), v_harga, v_nilai, p_tanggal, p_keterangan,
        v_aktor, v_aktor
    ) returning id into v_pengeluaran_id;

    v_jurnal := public.k10_jurnal(
        p_tanggal, 'PEMAKAIAN_BAHAN', v_pengeluaran_id, v_nomor,
        'Bahan keluar untuk ' || v_nomor,
        'barang_dalam_proses', 'persediaan_bahan', v_nilai, v_aktor
    );
    v_jurnal_id := (v_jurnal->>'jurnal_id')::uuid;

    perform public.k10_event(
        p_wo_id, 'BAHAN', 'PEMAKAIAN_BAHAN', v_pengeluaran_id, v_jurnal_id,
        v_nilai, p_tanggal, v_aktor, p_keterangan
    );

    if not v_sudah_ada and v_spk->>'status' in ('BAHAN_CUKUP', 'BAHAN_SIAP') then
        v_transisi := public.k10_pindah_spk(p_wo_id, null, 'BERJALAN', 'MULAI', v_aktor, null);
    end if;

    v_hasil := jsonb_build_object(
        'pengeluaran_id', v_pengeluaran_id,
        'mutasi_id', v_mutasi_id,
        'nilai_keluar', v_nilai::text,
        'harga_satuan', v_harga::text,
        'jurnal_id', v_jurnal_id,
        'dokumen', case when v_transisi is null then null::jsonb else v_transisi->'dokumen' end,
        'riwayat_id', case when v_transisi is null then null::jsonb else v_transisi->'riwayat_id' end,
        'wo_id', p_wo_id
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'KELUARKAN_BAHAN', v_hasil);
    return v_hasil;
end;
$$;

-- ---------------------------------------------------------------------------
-- PR-005 AC-12: a REJECTED WO writes off the entire WIP balance, including
-- the part that falls inside the reject tolerance. The tolerance-based rule
-- stays in force for QC_PASSED / REWORK.
-- ---------------------------------------------------------------------------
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
    select coalesce(sum(case
        when e.jenis = 'KERUGIAN' then -e.nominal
        when e.jenis = 'PENYESUAIAN_HPP' and e.sumber_tipe = 'PEMAKAIAN_BAHAN' then -e.nominal
        else e.nominal
    end), 0)
    into v_total_biaya
    from public.biaya_produksi_event e where e.wo_id = p_wo_id;
    v_biaya_per_unit := round(v_total_biaya / v_diproses, 4);
    v_kerugian := case
        when v_keputusan = 'REJECTED' then round(greatest(0::numeric, v_total_biaya), 0)::numeric(18,2)
        else round(
            greatest(0::numeric, v_reject - (coalesce(v_toleransi, 0) / 100) * v_diproses)
            * v_biaya_per_unit, 0
        )::numeric(18,2)
    end;
    v_nilai_per_unit_baik := case
        when v_lulus > 0 then round(greatest(0::numeric, v_total_biaya - v_kerugian) / v_lulus, 0)::numeric(18,2)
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

-- ---------------------------------------------------------------------------
-- PR-006 AC-12: events already contain every cost charged to the WO (including
-- a late TKL booking after SELESAI). The WIP remainder is the same amount
-- still sitting on the WIP account because barang jadi was valued earlier,
-- so adding it to total_hpp double-counted 500 (13300 instead of 12800).
-- Keep the balancing journal; stop adding v_sisa to the HPP total.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- PR-003 AC-08: D-33 allows both Produksi and Gudang to submit a material
-- request; the old wrapper only accepted Produksi.
-- ---------------------------------------------------------------------------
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
    v_pr jsonb;
begin
    if v_hasil is not null then
        return v_hasil;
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

-- ---------------------------------------------------------------------------
-- PR-003 AC-01/02: atomic material check. Need = ceil(target × qty_per_unit ×
-- (1 + scrap)) per BOM component; available = stock in the WO warehouse minus
-- the same need pledged by other WOs in BAHAN_CUKUP/BAHAN_SIAP. The RPC reads
-- stock only, then moves DIRENCANAKAN → CEK_BAHAN → BAHAN_CUKUP/BAHAN_KURANG
-- in one transaction; no stock mutation is written.
-- ---------------------------------------------------------------------------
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
        select coalesce(ss.qty, 0) into v_tersedia
        from public.saldo_stok ss
        where ss.produk_id = v_baris.komponen_produk_id
          and ss.gudang_id = v_wo.gudang_id;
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

-- ---------------------------------------------------------------------------
-- PR-002 AC-13: WO target, target date, and source warehouse may be edited
-- only while DIRENCANAKAN. Identity/BOM version stay immutable (0032 trigger);
-- no status row is written because this is not a status transition.
-- ---------------------------------------------------------------------------
create or replace function public.k10_ubah_spk(
    p_aktor_id uuid,
    p_wo_id uuid,
    p_versi bigint,
    p_target_qty numeric,
    p_tgl_target_selesai date,
    p_gudang_id uuid,
    p_kunci_idempotensi text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.k10_assert_peran(p_aktor_id, array['Produksi']);
    v_hasil jsonb := public.k10_idempotensi_mulai(p_kunci_idempotensi, 'UBAH_SPK');
    v_spk jsonb := public.k10_spk(p_wo_id);
    v_wo public.perintah_produksi;
    v_dokumen public.dokumen;
begin
    if v_hasil is not null then
        return v_hasil;
    end if;
    if v_spk is null then
        raise exception 'Perintah produksi tidak ditemukan.';
    end if;
    if v_spk->>'status' <> 'DIRENCANAKAN' then
        raise exception 'Perintah sudah diproses. Data tidak bisa diubah pada status %.', v_spk->>'status';
    end if;
    if p_target_qty is null or p_target_qty <= 0 then
        raise exception 'Target jumlah harus lebih dari nol.';
    end if;
    select * into v_wo from public.perintah_produksi where dokumen_id = p_wo_id;
    if p_tgl_target_selesai is null or p_tgl_target_selesai < v_wo.tanggal_perintah then
        raise exception 'Tanggal target selesai tidak boleh sebelum tanggal perintah dibuat.';
    end if;
    if not exists (select 1 from public.gudang where id = p_gudang_id and aktif = true) then
        raise exception 'Gudang tidak ditemukan atau tidak aktif.';
    end if;

    update public.dokumen set
        versi = versi + 1, updated_by = v_aktor, updated_at = now()
    where id = p_wo_id and versi = p_versi
    returning * into v_dokumen;
    if not found then
        raise exception 'Versi dokumen sudah berubah. Muat ulang SPK.';
    end if;

    update public.perintah_produksi set
        target_qty = p_target_qty::numeric(18,4),
        tgl_target_selesai = p_tgl_target_selesai,
        gudang_id = p_gudang_id,
        updated_by = v_aktor,
        updated_at = now()
    where dokumen_id = p_wo_id;

    v_hasil := jsonb_build_object(
        'wo_id', p_wo_id,
        'target_qty', p_target_qty::text,
        'tgl_target_selesai', p_tgl_target_selesai::text,
        'gudang_id', p_gudang_id::text,
        'dokumen', public.dokumen_json(v_dokumen)
    );
    perform public.k10_idempotensi_simpan(p_kunci_idempotensi, 'UBAH_SPK', v_hasil);
    return v_hasil;
end;
$$;

-- ---------------------------------------------------------------------------
-- PR-003 AC-05/12: an approved or rejected material request moves its WO to
-- MENUNGGU_PEMBELIAN / DIBATALKAN. Keep the hook on the document status change
-- so every caller of the FND-004 engine (RPC, server action, UI) is covered.
-- ---------------------------------------------------------------------------
create or replace function public.trg_k10_pr_wo_status()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_wo_id uuid;
    v_status_wo text;
    v_tujuan text;
    v_aksi text;
    v_alasan text;
begin
    if tg_op <> 'UPDATE'
        or new.tipe <> 'PERMINTAAN_PEMBELIAN'
        or old.status is not distinct from new.status
        or new.status not in ('DISETUJUI', 'DITOLAK') then
        return null;
    end if;

    select pp.wo_id into v_wo_id
    from public.permintaan_pembelian pp where pp.dokumen_id = new.id;
    if v_wo_id is null then
        return null;
    end if;
    select d.status into v_status_wo from public.dokumen d where d.id = v_wo_id;
    if v_status_wo is distinct from 'BAHAN_KURANG' then
        return null;
    end if;

    if new.status = 'DISETUJUI' then
        v_tujuan := 'MENUNGGU_PEMBELIAN';
        v_aksi := 'AJUKAN_PEMBELIAN';
    else
        v_tujuan := 'DIBATALKAN';
        v_aksi := 'BATAL';
    end if;
    select r.alasan into v_alasan
    from public.riwayat_status r
    where r.dokumen_id = new.id and r.aksi = case when new.status = 'DISETUJUI' then 'SETUJUI' else 'TOLAK' end
    order by r.created_at desc, r.id desc
    limit 1;

    perform public.k10_pindah_spk(
        v_wo_id, null, v_tujuan, v_aksi, coalesce(new.updated_by, new.created_by),
        coalesce(nullif(btrim(coalesce(v_alasan, '')), ''), 'Permintaan bahan ' || lower(new.status) || '.')
    );
    return null;
end;
$$;

drop trigger if exists trg_pr_wo_status on public.dokumen;
create trigger trg_pr_wo_status
after update of status on public.dokumen
for each row execute function public.trg_k10_pr_wo_status();

-- ---------------------------------------------------------------------------
-- PG-002 AC-13 / PG-003 AC-11: revisi_dokumen forced target REVISI, but the
-- PR lifecycle registers MENUNGGU_PERSETUJUAN → DIAJUKAN and DISETUJUI →
-- DIAJUKAN (aksi REVISI). Resolving the target from the current status uses
-- those registered transitions and resets the approval cycle as required.
-- ---------------------------------------------------------------------------
create or replace function public.revisi_dokumen(
    p_dokumen_id uuid,
    p_versi bigint,
    p_aktor_id uuid,
    p_alasan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_status text;
    v_target text;
begin
    select status into v_status from public.dokumen where id = p_dokumen_id;
    if not found then
        raise exception 'Dokumen tidak ditemukan.';
    end if;
    v_target := case
        when v_status in ('MENUNGGU_PERSETUJUAN', 'DISETUJUI') then 'DIAJUKAN'
        else 'REVISI'
    end;
    return public.catat_transisi_dokumen_internal(
        p_dokumen_id, p_versi, v_target, 'REVISI', p_aktor_id, p_alasan,
        null, false, null, true
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- PG-007 AC-09/16 and PD-007 AC-08: SETUJUI history rows must carry a level
-- (ck_riwayat_status_setujui_level). Callers of pindah_status_dokumen have no
-- level parameter, so derive the next level of the current approval cycle.
-- setujui_dokumen() keeps writing its explicitly validated level.
-- ---------------------------------------------------------------------------
create or replace function public.pindah_status_dokumen(
    p_dokumen_id uuid,
    p_versi bigint,
    p_status_tujuan text,
    p_aksi text,
    p_aktor_id uuid,
    p_alasan text default null,
    p_diposting boolean default false,
    p_reset_approval boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_dokumen public.dokumen;
    v_jenis public.jenis_dokumen;
    v_aktor_id uuid := public.validasi_aktor_dokumen(p_aktor_id);
    v_count integer;
    v_approved integer;
    v_missing integer;
    v_reset boolean;
    v_level smallint;
begin
    if p_status_tujuan is null or p_aksi is null then
        raise exception 'Status dan aksi tujuan wajib diisi.';
    end if;

    select * into v_dokumen from public.dokumen where id = p_dokumen_id;
    if not found then
        raise exception 'Dokumen tidak ditemukan.';
    end if;
    select * into v_jenis from public.jenis_dokumen where tipe = v_dokumen.tipe;

    if p_status_tujuan = 'DISETUJUI' and v_jenis.perlu_approval then
        v_count := jsonb_array_length(v_dokumen.approval_snapshot);
        select count(distinct level) into v_approved
        from public.riwayat_status
        where dokumen_id = p_dokumen_id
          and siklus_approval = v_dokumen.siklus_approval
          and aksi = 'SETUJUI'
          and level is not null;

        if v_count = 0 then
            raise exception 'Aturan approval untuk nilai ini belum ada.';
        end if;
        if v_approved < v_count then
            v_missing := v_approved + 1;
            raise exception 'Persetujuan level % belum lengkap.', v_missing;
        end if;
    end if;

    if p_aksi = 'SETUJUI' then
        select (coalesce(max(level), 0) + 1)::smallint into v_level
        from public.riwayat_status
        where dokumen_id = p_dokumen_id
          and siklus_approval = v_dokumen.siklus_approval
          and aksi = 'SETUJUI';
    end if;

    v_reset := coalesce(p_reset_approval, p_aksi = 'REVISI');

    return public.catat_transisi_dokumen_internal(
        p_dokumen_id, p_versi, p_status_tujuan, p_aksi, v_aktor_id, p_alasan,
        v_level, p_diposting, case when v_reset then '[]'::jsonb else null end, v_reset
    );
end;
$$;

revoke all on function public.k10_cek_bahan_spk(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.k10_ubah_spk(uuid, uuid, bigint, numeric, date, uuid, text) from public, anon, authenticated;
revoke all on function public.trg_k10_pr_wo_status() from public, anon, authenticated;
grant execute on function public.k10_cek_bahan_spk(uuid, uuid, text) to service_role;
grant execute on function public.k10_ubah_spk(uuid, uuid, bigint, numeric, date, uuid, text) to service_role;
