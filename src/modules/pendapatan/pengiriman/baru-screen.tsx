import { ErrorState, PageHeader } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PengirimanForm } from "./components/pengiriman-form";
import { listPesananSiapKirim } from "./queries";
import type { PesananSiapKirimRef } from "./types";
import { PAGE_CLASS } from "./ui";

type PengirimanBaruScreenProps = {
  profile: Profile;
};

export async function PengirimanBaruScreen({
  profile,
}: PengirimanBaruScreenProps) {
  const canCreate = cekIzin(profile.peran, "buat_pengiriman");

  if (!canCreate) {
    return (
      <section aria-label="Akses ditolak" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki akses untuk membuat dokumen pengiriman. Hubungi administrator jika akses diperlukan."
        />
      </section>
    );
  }

  let pesananList: PesananSiapKirimRef[];
  try {
    pesananList = await listPesananSiapKirim();
  } catch {
    return (
      <section aria-label="Buat pengiriman" className={PAGE_CLASS}>
        <ErrorState
          judul="Gagal memuat pesanan"
          teks="Daftar pesanan siap kirim belum dapat ditampilkan. Coba muat ulang halaman."
        />
      </section>
    );
  }

  return (
    <section aria-label="Buat pengiriman baru" className={PAGE_CLASS}>
      <PageHeader
        breadcrumb={[
          "Siklus Pendapatan",
          "Pengiriman & Surat Jalan",
          "Baru",
        ]}
        description="Pilih pesanan berstatus Siap Kirim atau Terkirim Sebagian untuk menyiapkan draf surat jalan."
        title="Buat Pengiriman & Surat Jalan"
      />

      <PengirimanForm pesananList={pesananList} />
    </section>
  );
}
