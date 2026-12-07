import type { SupabaseClient } from "@supabase/supabase-js";

import { fail, ok, type Result } from "@/lib/result";

import { parseTarifPpn } from "./calc";

/**
 * Tarif PPN sebagai pecahan (0,11) untuk tanggal dokumen.
 *
 * Sumber tunggalnya `konfigurasi_pajak` lewat fungsi database
 * `tarif_ppn_untuk`, sehingga pesanan, faktur, dan pengadaan membaca versi
 * tarif yang sama. `null` berarti belum ada tarif aktif untuk tanggal itu;
 * pemanggil wajib menolak dokumen, bukan memakai tarif cadangan.
 */
export async function getTarifPpnUntukTanggal(
  client: SupabaseClient,
  tanggal: string,
): Promise<Result<number | null>> {
  const { data, error } = await client.rpc("tarif_ppn_untuk", {
    p_tanggal: tanggal,
  });

  if (error) {
    return fail("Tarif PPN gagal dibaca dari konfigurasi pajak.");
  }

  const hasil = parseTarifPpn(data);
  if (!hasil.valid) {
    return fail("Tarif PPN pada konfigurasi pajak tidak valid.");
  }

  return ok(hasil.nilai);
}
