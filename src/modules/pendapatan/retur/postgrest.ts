/**
 * PostgREST relation names for retur rows. The product code column is `kode`
 * and the base unit relationship is `satuan_dasar_id`; the old `kode_produk` /
 * `satuan_id` spellings make PostgREST reject the whole select with a 400.
 */
export const RELASI_PRODUK_RETUR =
  "produk:produk_id ( kode, nama, satuan:satuan_dasar_id ( kode ) )";

export const RELASI_GUDANG_RETUR = "gudang:gudang_id ( nama )";
