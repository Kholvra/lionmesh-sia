import { LoadingState } from "@/components/ui/states";

export default function DetailJurnalLoading() {
  return (
    <LoadingState
      judul="Memuat detail jurnal"
      teks="Baris akun, debit, dan kredit jurnal sedang disiapkan."
    />
  );
}
