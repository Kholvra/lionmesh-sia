-- One BOM version must be reusable by later production orders. The unique pair
-- (bom_versi_id, produk_id) from 0032 capped each BOM version at a single WO
-- forever and is not needed for the composite FK to bom_versi (id, produk_id),
-- whose uniqueness already lives on the parent table.
alter table public.perintah_produksi
  drop constraint if exists uq_perintah_produksi_versi_produk;
