import { LoadingState } from "@/components/ui";
import { PAGE_CLASS } from "@/modules/pendapatan/pembayaran/ui";

export default function PembayaranLoading() {
  return (
    <main className={PAGE_CLASS}>
      <LoadingState
        judul="Memuat penerimaan pembayaran"
        teks="Daftar penerimaan pembayaran pelanggan dan alokasi piutang sedang disiapkan."
      />
    </main>
  );
}
