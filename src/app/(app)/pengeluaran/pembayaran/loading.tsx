import { LoadingState } from "@/components/ui/states";

export default function PembayaranPemasokLoading() {
  return (
    <LoadingState
      judul="Memuat pembayaran pemasok"
      teks="Daftar utang dan pembayaran sedang disiapkan."
    />
  );
}
