import Link from "next/link";

import { ErrorState, PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PengirimanTable } from "./components/pengiriman-table";
import { PATH_PENGIRIMAN_BARU } from "./constants";
import { listPengiriman } from "./queries";
import type { PengirimanRingkas } from "./types";
import { PAGE_CLASS } from "./ui";

type PengirimanListScreenProps = {
  profile: Profile;
  cari?: string;
  status?: string;
};

export async function PengirimanListScreen({
  profile,
  cari,
  status,
}: PengirimanListScreenProps) {
  const canCreate = cekIzin(profile.peran, "buat_pengiriman");
  const peranDikenal = Object.values(MATRIKS_IZIN).some((daftar) =>
    (daftar as readonly string[]).includes(profile.peran as string),
  );

  if (!profile.peran || !peranDikenal) {
    return (
      <section aria-label="Akses ditolak" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki akses untuk melihat data pengiriman. Hubungi administrator jika akses diperlukan."
        />
      </section>
    );
  }

  let items: PengirimanRingkas[];
  try {
    items = await listPengiriman(cari, status);
  } catch {
    return (
      <section aria-label="Daftar pengiriman" className={PAGE_CLASS}>
        <ErrorState
          judul="Gagal memuat pengiriman"
          teks="Daftar pengiriman belum dapat ditampilkan. Coba muat ulang halaman."
        />
      </section>
    );
  }

  return (
    <section
      aria-label="Daftar pengiriman dan surat jalan"
      className={PAGE_CLASS}
    >
      <PageHeader
        actions={
          <>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/pendapatan/pesanan"
            >
              Pesanan Penjualan
            </Link>
            {canCreate ? (
              <Link
                className={buttonVariants({ variant: "default" })}
                href={PATH_PENGIRIMAN_BARU}
              >
                + Buat Pengiriman
              </Link>
            ) : null}
          </>
        }
        breadcrumb={["Siklus Pendapatan", "Pengiriman & Surat Jalan"]}
        description="Terbitkan surat jalan dari pesanan yang telah dialokasikan, konfirmasi pengeluaran stok fisik, dan catat bukti terima pelanggan."
        title="Pengiriman & Surat Jalan"
      />

      <PengirimanTable items={items} />
    </section>
  );
}
