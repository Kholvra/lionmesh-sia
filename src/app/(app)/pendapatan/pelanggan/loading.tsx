import { LoadingState } from "@/components/ui/states";

export default function PelangganLoading() {
  return (
    <LoadingState
      judul="Memuat data pelanggan"
      teks="Daftar pelanggan, termin pembayaran, dan pagu kredit sedang disiapkan."
    />
  );
}
