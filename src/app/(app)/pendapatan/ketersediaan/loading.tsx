import { LoadingState } from "@/components/ui/states";

export default function KetersediaanLoading() {
  return (
    <LoadingState
      judul="Memuat ketersediaan barang"
      teks="Antrean pesanan terverifikasi dan alokasi stok sedang disiapkan."
    />
  );
}
