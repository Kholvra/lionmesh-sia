import { LoadingState } from "@/components/ui/states";

export default function PurchaseOrderLoading() {
  return (
    <LoadingState
      judul="Memuat purchase order"
      teks="Daftar PO dan permintaan siap diterbitkan sedang disiapkan."
    />
  );
}
