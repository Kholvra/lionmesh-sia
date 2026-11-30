import { LoadingState } from "@/components/ui/states";

export default function JurnalLoading() {
  return (
    <LoadingState
      judul="Memuat jurnal penjualan"
      teks="Daftar jurnal dari pengiriman, faktur, penerimaan, retur, dan pembalik sedang disiapkan."
    />
  );
}
