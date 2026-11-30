import { LoadingState } from "@/components/ui/states";

export default function ReturDetailLoading() {
  return (
    <LoadingState
      judul="Memuat detail retur"
      teks="Rincian barang, kredit memo, dan riwayat status sedang disiapkan."
    />
  );
}
