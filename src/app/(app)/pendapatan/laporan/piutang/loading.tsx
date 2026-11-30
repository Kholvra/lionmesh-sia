import { LoadingState } from "@/components/ui/states";

export default function LaporanPiutangLoading() {
  return (
    <LoadingState
      judul="Memuat laporan piutang"
      teks="Sisa piutang dan pengelompokan umur faktur sedang disiapkan."
    />
  );
}
