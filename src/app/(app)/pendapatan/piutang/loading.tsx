import { LoadingState } from "@/components/ui/states";

export default function PiutangLoading() {
  return (
    <LoadingState
      judul="Memuat daftar piutang"
      teks="Posisi piutang dan pengelompokan umur faktur sedang disiapkan."
    />
  );
}
