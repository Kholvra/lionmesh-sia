import { EmptyState } from "@/components/ui/states";

export default function DetailJurnalNotFound() {
  return (
    <EmptyState
      actionHref="/pendapatan/jurnal"
      actionLabel="Kembali ke daftar jurnal"
      judul="Jurnal tidak ditemukan"
      teks="Nomor jurnal yang diminta tidak tersedia atau sudah dihapus."
    />
  );
}
