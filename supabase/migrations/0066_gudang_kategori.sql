-- Gudang kategori: BAHAN for production inputs, JADI for finished goods,
-- UMUM for warehouses that may receive either. Backfill the two seed
-- warehouses from their existing names; new warehouses default to UMUM.
alter table public.gudang
  add column if not exists kategori text not null default 'UMUM';

alter table public.gudang
  drop constraint if exists ck_gudang_kategori;
alter table public.gudang
  add constraint ck_gudang_kategori check (kategori in ('BAHAN', 'JADI', 'UMUM'));

update public.gudang set kategori = 'BAHAN'
where kategori = 'UMUM' and (kode = 'GDG-02' or nama ilike '%bahan%');

update public.gudang set kategori = 'JADI'
where kategori = 'UMUM' and (kode = 'GDG-01' or nama ilike '%barang jadi%');
