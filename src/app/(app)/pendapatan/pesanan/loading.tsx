import { LoadingState } from "@/components/ui/states";

export default function PesananLoading() {
  return (
    <LoadingState
      judul="Memuat pesanan penjualan"
      teks="Daftar pesanan, rincian produk, dan status kredit sedang disiapkan."
    />
  );
}
