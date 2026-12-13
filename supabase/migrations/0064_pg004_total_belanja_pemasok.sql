-- PG-004: a supplier total is real spend, sum(qty × harga) per line, not the
-- sum of unit prices. The cheapest-supplier check must use the same total the
-- comparison screen shows, otherwise a supplier that is cheapest per unit can
-- look cheapest even when the request's quantities make it the most expensive.
--
-- Forward fix for 0024, whose sum(harga) ignored permintaan_pembelian_item.qty.
-- Ties keep the existing rule: every supplier with the same lowest total is
-- treated as cheapest, so no reason is required for any of them.

create or replace function public.tetapkan_pemasok_pr_dengan_alasan(
    p_dokumen_id uuid,
    p_versi bigint,
    p_pemasok_id uuid,
    p_alasan text,
    p_aktor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    v_aktor uuid := public.pengadaan_assert_peran(p_aktor_id, array['Purchasing']);
    v_dokumen public.dokumen;
    v_alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
    v_jumlah_item integer;
    v_jumlah_dikutip integer;
    v_total_pemasok numeric(18,2);
    v_total_terendah numeric(18,2);
begin
    select * into v_dokumen from public.dokumen where id = p_dokumen_id for update;
    if not found
        or not exists (select 1 from public.permintaan_pembelian where dokumen_id = p_dokumen_id)
    then
        raise exception 'Permintaan pembelian tidak ditemukan.';
    end if;

    if v_dokumen.status <> 'DISETUJUI' then
        raise exception 'Pemasok hanya bisa dipilih untuk permintaan yang sudah disetujui';
    end if;

    if not exists (select 1 from public.pemasok where id = p_pemasok_id and aktif = true) then
        raise exception 'Pemasok nonaktif tidak bisa dipilih';
    end if;

    select count(*) into v_jumlah_item
    from public.permintaan_pembelian_item
    where permintaan_id = p_dokumen_id;

    if v_jumlah_item = 0 then
        raise exception 'Permintaan tidak punya barang untuk dipasok';
    end if;

    -- Harga terbaru per barang adalah harga berlaku pemasok itu. Every line is
    -- rounded to cents before summing, matching the screen's row subtotals.
    with terbaru as (
        select distinct on (item_id) item_id, harga
        from public.penawaran_harga
        where permintaan_id = p_dokumen_id and pemasok_id = p_pemasok_id
        order by item_id, tanggal desc, created_at desc
    )
    select count(*), coalesce(sum(round(terbaru.harga * item.qty, 2)), 0)
    into v_jumlah_dikutip, v_total_pemasok
    from terbaru
    join public.permintaan_pembelian_item item on item.id = terbaru.item_id
    where item.permintaan_id = p_dokumen_id;

    if v_jumlah_dikutip <> v_jumlah_item then
        raise exception 'Pemasok harus punya harga untuk semua barang permintaan';
    end if;

    with terbaru as (
        select distinct on (pemasok_id, item_id) pemasok_id, item_id, harga
        from public.penawaran_harga
        where permintaan_id = p_dokumen_id
        order by pemasok_id, item_id, tanggal desc, created_at desc
    ),
    lengkap as (
        select terbaru.pemasok_id, sum(round(terbaru.harga * item.qty, 2)) as total
        from terbaru
        join public.permintaan_pembelian_item item on item.id = terbaru.item_id
        where item.permintaan_id = p_dokumen_id
        group by terbaru.pemasok_id
        having count(*) = v_jumlah_item
    )
    select min(total) into v_total_terendah from lengkap;

    if v_total_pemasok > v_total_terendah and v_alasan is null then
        raise exception 'Alasan pemilihan wajib diisi karena bukan harga terendah';
    end if;

    update public.permintaan_pembelian
    set pemasok_id = p_pemasok_id,
        alasan_pemilihan = v_alasan,
        updated_by = v_aktor,
        updated_at = now()
    where dokumen_id = p_dokumen_id;

    return public.pindah_status_dokumen(
        p_dokumen_id, p_versi, 'PEMASOK_DITETAPKAN', 'PILIH_PEMASOK', v_aktor, null
    );
end;
$$;
