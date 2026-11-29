-- Hotfix: D-77 renamed role `selisih_harga_pembelian` to `selisih_pembulatan`
-- (migration 0045), but `sahkan_invoice_pemasok` (from 0028) still posted its
-- selisih lines under the old role, so any invoice with selisih <> 0 failed
-- with 'Akun tidak ditemukan'. Forward-only replace; 0028 untouched.

create or replace function public.sahkan_invoice_pemasok(
    p_dokumen_id uuid,
    p_versi bigint,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.pengadaan_assert_peran(p_aktor_id, array['Accounting']);
    v_dokumen public.dokumen;
    v_invoice public.invoice_pemasok;
    v_total_po numeric(18,2) := 0;
    v_selisih numeric(18,2);
    v_baris jsonb := '[]'::jsonb;
    v_jurnal jsonb;
    v_jurnal_id uuid;
    v_hasil jsonb;
begin
    select * into v_dokumen from public.dokumen where id = p_dokumen_id for update;
    if not found then
        raise exception 'Invoice pemasok tidak ditemukan.';
    end if;
    if v_dokumen.versi <> p_versi then
        raise exception 'Dokumen ini sudah diproses oleh pengguna lain. Muat ulang untuk melihat status terbaru.';
    end if;
    if v_dokumen.status <> 'COCOK' then
        raise exception 'Hanya invoice COCOK yang bisa disahkan. Status saat ini: %.', v_dokumen.status;
    end if;
    if v_dokumen.pembuat_id = v_aktor then
        raise exception 'Pencatat invoice tidak bisa mengesahkan invoice yang sama.';
    end if;

    select * into v_invoice from public.invoice_pemasok where dokumen_id = p_dokumen_id;

    select coalesce(sum(round(ii.qty * pi.harga_satuan, 2)), 0) into v_total_po
    from public.invoice_pemasok_item ii
    join public.penerimaan_item qi on qi.id = ii.penerimaan_item_id
    join public.po_item pi on pi.id = qi.po_item_id
    where ii.invoice_id = p_dokumen_id;

    v_selisih := round(v_invoice.dpp_total - v_total_po, 2);

    if v_total_po > 0 then
        v_baris := v_baris || jsonb_build_object(
            'akun_peran', 'gr_ir', 'debit', v_total_po::text, 'kredit', '0'
        );
    end if;

    if v_invoice.ppn_nilai > 0 then
        v_baris := v_baris || jsonb_build_object(
            'akun_peran', 'ppn_masukan', 'debit', v_invoice.ppn_nilai::text, 'kredit', '0'
        );
    end if;

    if v_selisih > 0 then
        v_baris := v_baris || jsonb_build_object(
            'akun_peran', 'selisih_pembulatan', 'debit', v_selisih::text, 'kredit', '0'
        );
    elsif v_selisih < 0 then
        v_baris := v_baris || jsonb_build_object(
            'akun_peran', 'selisih_pembulatan', 'debit', '0', 'kredit', (-v_selisih)::text
        );
    end if;

    v_baris := v_baris || jsonb_build_object(
        'akun_peran', 'utang_usaha', 'debit', '0', 'kredit', v_invoice.total::text
    );

    v_jurnal := public.post_journal(
        now(),
        'INVOICE_PEMASOK',
        p_dokumen_id,
        v_dokumen.nomor,
        'SAHKAN',
        v_baris,
        'IDR',
        v_aktor,
        null
    );
    v_jurnal_id := (v_jurnal->>'jurnal_id')::uuid;

    update public.invoice_pemasok
    set jurnal_id = v_jurnal_id, updated_by = v_aktor, updated_at = now()
    where dokumen_id = p_dokumen_id;

    v_hasil := public.pindah_status_dokumen(
        p_dokumen_id, p_versi, 'TERCATAT', 'SAHKAN', v_aktor, null
    );

    return v_hasil || jsonb_build_object(
        'jurnal_id', v_jurnal_id,
        'total_po', v_total_po::text,
        'selisih', v_selisih::text
    );
end;
$$;
