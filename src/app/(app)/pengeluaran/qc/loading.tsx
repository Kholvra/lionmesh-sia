import { LoadingState } from "@/components/ui/states";

export default function QcLoading() {
  return (
    <LoadingState
      judul="Memuat QC bahan"
      teks="Penerimaan dan baris yang menunggu pemeriksaan sedang disiapkan."
    />
  );
}
