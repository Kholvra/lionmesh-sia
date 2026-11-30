import { LoadingState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/faktur/ui";

export default function FakturLoading() {
  return (
    <main className={PAGE_CLASS}>
      <LoadingState
        judul="Memuat faktur penjualan"
        teks="Daftar faktur penjualan dan posisi piutang sedang disiapkan."
      />
    </main>
  );
}
