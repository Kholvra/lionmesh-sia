import { LoadingState } from "@/components/ui/states";

export default function PesananDetailLoading() {
  return (
    <LoadingState
      judul="Memuat detail pesanan"
      teks="Rincian barang, riwayat status, dan data stok sedang disiapkan."
    />
  );
}
