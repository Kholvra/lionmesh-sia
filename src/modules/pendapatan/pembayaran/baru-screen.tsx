import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PembayaranForm } from "./components/pembayaran-form";
import { listPelangganDenganTagihan } from "./queries";
import type { PelangganTagihanRef } from "./types";
import { PAGE_CLASS } from "./ui";

type PembayaranBaruScreenProps = {
  profile: Profile;
};

export async function PembayaranBaruScreen({
  profile,
}: PembayaranBaruScreenProps) {
  const canCatat = cekIzin(profile.peran, "catat_pembayaran_piutang");

  if (!canCatat) {
    return (
      <ErrorState
        judul="Akses ditolak"
        teks="Anda tidak memiliki izin untuk mencatat penerimaan pembayaran."
      />
    );
  }

  let pelangganList: PelangganTagihanRef[];
  try {
    pelangganList = await listPelangganDenganTagihan();
  } catch {
    return (
      <ErrorState
        judul="Data pelanggan gagal dimuat"
        teks="Terjadi kesalahan saat memuat pelanggan dengan tagihan terbuka. Coba muat ulang halaman ini."
      />
    );
  }

  return (
    <section aria-label="Catat pembayaran baru" className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={["Siklus Pendapatan", "Penerimaan Pembayaran", "Baru"]}
        description="Pilih pelanggan dan masukkan nominal penerimaan. Verifikasi dan alokasi ke faktur tertua dilakukan setelah pembayaran dicatat."
        title="Catat Penerimaan Pembayaran"
      />

      <PembayaranForm pelangganList={pelangganList} />
    </section>
  );
}
