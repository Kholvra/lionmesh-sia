import { LoadingState } from "@/components/ui/states";

export default function PemilihanPemasokLoading() {
  return (
    <LoadingState
      judul="Memuat pemilihan pemasok"
      teks="Perbandingan harga dan daftar pemasok sedang disiapkan."
    />
  );
}
