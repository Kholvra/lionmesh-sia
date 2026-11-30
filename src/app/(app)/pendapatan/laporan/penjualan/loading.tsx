import { LoadingState } from "@/components/ui/states";

export default function LaporanPenjualanLoading() {
  return (
    <LoadingState
      judul="Memuat laporan penjualan"
      teks="Rincian faktur, retur, dan penjualan neto sedang disiapkan."
    />
  );
}
