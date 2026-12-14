import type { SupabaseClient } from "@supabase/supabase-js";

import { listAkunAktif, listBarisJurnal } from "@/core/ledger/report-queries";
import { fail, ok, type Result } from "@/lib/result";
import {
  hitungRekonsiliasiStok,
  type BarisJurnalRekonsiliasi,
  type HasilRekonsiliasiStok,
  type MutasiRekonsiliasi,
} from "./rekonsiliasi-stok";
import { listSaldoStok } from "./queries";
import {
  listGudangRingkas,
  listMutasiPeriode,
  listProdukRingkas,
} from "./report-queries";

/**
 * INT-003 core read path. All four sources come from core inventory/ledger
 * queries (D-25, ARCH-08); the comparison itself never writes (INV-03).
 */
export async function muatRekonsiliasiStok(
  supabase: SupabaseClient,
  filter: { selesai?: string } = {},
): Promise<Result<HasilRekonsiliasiStok>> {
  const [saldo, mutasi, produk, gudang, akun, jurnal] = await Promise.all([
    listSaldoStok(supabase),
    listMutasiPeriode(supabase, { selesai: filter.selesai }),
    listProdukRingkas(supabase),
    listGudangRingkas(supabase),
    listAkunAktif(supabase),
    listBarisJurnal(supabase, { selesai: filter.selesai }),
  ]);

  if (!saldo.ok) return saldo;
  if (!mutasi.ok) return mutasi;
  if (!produk.ok) return produk;
  if (!gudang.ok) return gudang;
  if (!akun.ok) return akun;
  if (!jurnal.ok) return jurnal;

  const mutasiRekonsiliasi: MutasiRekonsiliasi[] = [];
  for (const item of mutasi.data) {
    if (!item.produkId || !item.gudangId) {
      return fail("Mutasi stok tidak memuat produk dan gudang.");
    }
    mutasiRekonsiliasi.push({
      id: item.id,
      produkId: item.produkId,
      gudangId: item.gudangId,
      tanggal: item.tanggal,
      tipe: item.tipe,
      qty: item.qty,
      sumberTipe: item.sumberTipe,
    });
  }

  const barisJurnal: BarisJurnalRekonsiliasi[] = jurnal.data.map((item) => ({
    akunPeran: item.akunPeran,
    debit: item.debit,
    kredit: item.kredit,
  }));

  return ok(
    hitungRekonsiliasiStok({
      saldo: saldo.data.map((item) => ({
        produkId: item.produk_id,
        gudangId: item.gudang_id,
        qty: item.qty,
        nilai: item.nilai,
        hargaRata: item.harga_rata,
      })),
      mutasi: mutasiRekonsiliasi,
      produk: produk.data,
      gudang: gudang.data,
      akun: akun.data,
      jurnal: barisJurnal,
    }),
  );
}
