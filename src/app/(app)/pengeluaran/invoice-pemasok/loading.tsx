import { LoadingState } from "@/components/ui/states";

export default function InvoicePemasokLoading() {
  return (
    <LoadingState
      judul="Memuat invoice pemasok"
      teks="Daftar invoice dan penerimaan siap ditagih sedang disiapkan."
    />
  );
}
