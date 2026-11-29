import { LoadingState } from "@/components/ui/states";

export default function RekonsiliasiBankLoading() {
  return (
    <LoadingState
      judul="Memuat rekonsiliasi bank"
      teks="Mutasi bank dan baris jurnal kas sedang disiapkan."
    />
  );
}
