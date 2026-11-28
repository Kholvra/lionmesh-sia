import { LoadingState } from "@/components/ui/states";

export default function PenerimaanLoading() {
  return (
    <LoadingState
      judul="Memuat penerimaan barang"
      teks="Daftar penerimaan dan PO siap diterima sedang disiapkan."
    />
  );
}
