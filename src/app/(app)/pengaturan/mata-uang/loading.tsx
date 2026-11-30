import { LoadingState } from "@/components/ui/states";

export default function Loading() {
  return (
    <LoadingState
      judul="Memuat master mata uang dan kurs"
      teks="Data master sedang disiapkan."
    />
  );
}
