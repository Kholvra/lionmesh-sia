import { LoadingState } from "@/components/ui/states";

export default function ReturPemasokLoading() {
  return (
    <LoadingState
      judul="Memuat retur pemasok"
      teks="Daftar retur dan penerimaan dengan qty gagal sedang disiapkan."
    />
  );
}
