-- QC lulus is the moment a WO's purchased materials are physically ready.
-- Advance MENUNGGU_PEMBELIAN -> BAHAN_SIAP only when every PR line linked to
-- this receipt's PO is covered by cumulative QC-passed quantities. Partial
-- receipts keep the WO waiting; repeated QC updates are no-ops once BAHAN_SIAP.
create or replace function public.trg_k10_penerimaan_qc_spk_status()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_po_id uuid;
    v_permintaan_id uuid;
    v_wo_id uuid;
    v_status_wo text;
    v_kurang integer;
begin
    if tg_op <> 'UPDATE'
        or new.tipe <> 'PENERIMAAN_BARANG'
        or new.status <> 'QC_LULUS'
        or old.status is not distinct from new.status then
        return null;
    end if;

    select po_id into v_po_id
    from public.penerimaan where dokumen_id = new.id;
    if v_po_id is null then
        return null;
    end if;

    select permintaan_id into v_permintaan_id
    from public.po where dokumen_id = v_po_id;
    if v_permintaan_id is null then
        return null;
    end if;

    select wo_id into v_wo_id
    from public.permintaan_pembelian where dokumen_id = v_permintaan_id;
    if v_wo_id is null then
        return null;
    end if;

    select status into v_status_wo
    from public.dokumen where id = v_wo_id;
    if v_status_wo is distinct from 'MENUNGGU_PEMBELIAN' then
        return null;
    end if;

    select count(*) into v_kurang
    from (
        select pri.produk_id, sum(pri.qty) as butuh
        from public.permintaan_pembelian_item pri
        where pri.permintaan_id = v_permintaan_id
        group by pri.produk_id
    ) b
    where b.butuh > coalesce((
        select sum(pi.qty_lulus)
        from public.penerimaan_item pi
        join public.po_item poi on poi.id = pi.po_item_id
        join public.po p on p.dokumen_id = poi.po_id
        join public.dokumen dp on dp.id = pi.penerimaan_id
        where p.permintaan_id = v_permintaan_id
          and poi.produk_id = b.produk_id
          and dp.status = 'QC_LULUS'
    ), 0);

    if v_kurang > 0 then
        return null;
    end if;

    perform public.k10_pindah_spk(
        v_wo_id,
        null,
        'BAHAN_SIAP',
        'TERIMA_BAHAN',
        coalesce(new.updated_by, new.created_by),
        'Penerimaan terkait sudah lolos QC.'
    );
    return null;
end;
$$;

revoke all on function public.trg_k10_penerimaan_qc_spk_status() from public, anon, authenticated;

drop trigger if exists trg_k10_penerimaan_qc_spk_status on public.dokumen;
create trigger trg_k10_penerimaan_qc_spk_status
after update of status on public.dokumen
for each row execute function public.trg_k10_penerimaan_qc_spk_status();
