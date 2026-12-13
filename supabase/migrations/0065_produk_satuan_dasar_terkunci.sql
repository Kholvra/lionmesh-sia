-- Keputusan 6A: base unit is immutable once the product is used by stock or
-- any document/quantity. A BEFORE UPDATE trigger catches every write path,
-- including simpan_produk, without replacing the existing RPC.
create or replace function public.c011_produk_satuan_terpakai(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select
        exists (select 1 from public.saldo_stok where produk_id = p_id and qty <> 0)
        or exists (select 1 from public.mutasi_stok where produk_id = p_id)
        or exists (select 1 from public.perintah_produksi where produk_id = p_id)
        or exists (select 1 from public.pengeluaran_bahan where produk_id = p_id)
        or exists (select 1 from public.permintaan_pembelian_item where produk_id = p_id)
        or exists (select 1 from public.po_item where produk_id = p_id)
        or exists (select 1 from public.pesanan_item where produk_id = p_id)
        or exists (select 1 from public.pengiriman_item where produk_id = p_id)
        or exists (select 1 from public.faktur_item where produk_id = p_id)
        or exists (select 1 from public.retur_penjualan_item where produk_id = p_id)
        or exists (select 1 from public.produk_komponen where komponen_produk_id = p_id)
        or exists (select 1 from public.bom where produk_id = p_id)
        or exists (select 1 from public.bom_versi where produk_id = p_id);
$$;

revoke all on function public.c011_produk_satuan_terpakai(uuid) from public, anon;
grant execute on function public.c011_produk_satuan_terpakai(uuid) to authenticated;

create or replace function public.trg_produk_satuan_terkunci()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    if new.satuan_dasar_id is distinct from old.satuan_dasar_id
       and public.c011_produk_satuan_terpakai(old.id) then
        raise exception 'Satuan dasar tidak dapat diubah karena produk sudah dipakai stok atau dokumen.';
    end if;
    return new;
end;
$$;

drop trigger if exists trg_produk_satuan_terkunci on public.produk;
create trigger trg_produk_satuan_terkunci
before update of satuan_dasar_id on public.produk
for each row execute function public.trg_produk_satuan_terkunci();
