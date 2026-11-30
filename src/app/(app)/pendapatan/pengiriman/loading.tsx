import { LoadingState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/pengiriman/ui";

export default function PengirimanLoading() {
  return (
    <main className={PAGE_CLASS}>
      <LoadingState
        judul="Memuat pengiriman dan surat jalan"
        teks="Daftar pengiriman dan rincian surat jalan sedang disiapkan."
      />
    </main>
  );
}
