import { LoadingState } from "@/components/ui/states";

export default function LaporanKasLoading() {
  return (
    <LoadingState
      judul="Memuat laporan penerimaan kas"
      teks="Mutasi debit kas dan bank untuk periode yang dipilih sedang disiapkan."
    />
  );
}
