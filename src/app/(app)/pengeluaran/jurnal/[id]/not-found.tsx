import { EmptyState } from "@/components/ui/states";

export default function DetailJurnalPengeluaranNotFound() {
  return (
    <EmptyState
      actionHref="/pengeluaran/jurnal"
      actionLabel="Kembali ke daftar jurnal pengeluaran"
      judul="Jurnal tidak ditemukan"
      teks="Nomor jurnal yang diminta tidak tersedia, sudah dihapus, atau bukan jurnal siklus Pengeluaran."
    />
  );
}
