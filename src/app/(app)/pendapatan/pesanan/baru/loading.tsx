import { LoadingState } from "@/components/ui/states";

export default function PesananBaruLoading() {
  return (
    <LoadingState
      judul="Memuat formulir pesanan"
      teks="Daftar pelanggan, produk, dan tarif pajak sedang disiapkan."
    />
  );
}
