import {
  bacaKonfigurasiEmail,
  getNotifikasiQueueContext,
  hitungBelumDibaca,
  listNotifikasiPenerima,
  prosesAntreanEmail,
  type Notifikasi,
} from "@/core/notifikasi";
import { createClient } from "@/lib/supabase/server";

export interface HalamanNotifikasiData {
  daftar: Notifikasi[];
  belumDibaca: number;
  error: string | null;
}

/**
 * Antrean email diproses saat layar dibuka: belum ada penjadwal di lingkungan
 * ini. Hasil pengiriman yang belum pasti menunggu pemeriksaan manusia;
 * transaksi pemicu tetap tidak terpengaruh (INV-02).
 */
async function prosesAntreanYangJatuhTempo(): Promise<void> {
  const konteks = await getNotifikasiQueueContext();
  if (!konteks.ok) return;

  const konfigurasi = bacaKonfigurasiEmail();
  await prosesAntreanEmail(konteks.data.supabase, {
    basisUrl: konfigurasi.basisUrl,
    batas: 5,
  });
}

export async function muatHalamanNotifikasi(
  penerimaId: string,
): Promise<HalamanNotifikasiData> {
  await prosesAntreanYangJatuhTempo();

  const supabase = await createClient();

  const [{ count }, hasil] = await Promise.all([
    supabase
      .from("notifikasi")
      .select("id", { count: "exact", head: true })
      .eq("penerima_id", penerimaId)
      .is("dibaca_at", null),
    listNotifikasiPenerima(supabase, penerimaId),
  ]);

  return {
    belumDibaca: count ?? hitungBelumDibaca(hasil.data),
    daftar: hasil.data,
    error: hasil.error,
  };
}
