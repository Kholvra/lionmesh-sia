import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { FakturTable } from "./components/faktur-table";
import { PATH_FAKTUR_BARU, PATH_PIUTANG } from "./constants";
import { listFaktur } from "./queries";
import { PAGE_CLASS } from "./ui";
import type { FakturRingkas } from "./types";

type FakturListScreenProps = {
  profile: Profile;
  cari?: string;
  status?: string;
};

export async function FakturListScreen({
  profile,
  cari,
  status,
}: FakturListScreenProps) {
  const canIssue = cekIzin(profile.peran, "terbitkan_faktur");
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canIssue && !canViewPiutang) {
    return (
      <section aria-label="Faktur penjualan" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki izin untuk melihat data faktur dan piutang penjualan."
          variant="compact"
        />
      </section>
    );
  }

  let items: FakturRingkas[];
  try {
    items = await listFaktur(cari, status);
  } catch {
    return (
      <section aria-label="Daftar faktur penjualan" className={PAGE_CLASS}>
        <ErrorState
          judul="Data faktur gagal dimuat"
          teks="Terjadi kendala saat mengambil daftar faktur penjualan. Silakan coba lagi nanti."
          variant="compact"
        />
      </section>
    );
  }

  return (
    <section aria-label="Daftar faktur penjualan" className={PAGE_CLASS}>
      <PageHeader
        actions={
          <>
            {canViewPiutang ? (
              <Link
                className={buttonVariants({ variant: "outline" })}
                href={PATH_PIUTANG}
              >
                Daftar Piutang & Umur Faktur
              </Link>
            ) : null}
            {canIssue ? (
              <Link
                className={buttonVariants({ variant: "default" })}
                href={PATH_FAKTUR_BARU}
              >
                + Buat Faktur
              </Link>
            ) : null}
          </>
        }
        breadcrumb={["Siklus Pendapatan", "Faktur Penjualan & Piutang"]}
        description="Terbitkan faktur penjualan dari pengiriman yang telah diberangkatkan, catat nomor faktur pajak, dan posting piutang usaha ke buku besar."
        title="Faktur Penjualan"
      />

      {items.length === 0 ? (
        <EmptyState
          judul="Belum ada faktur penjualan tercatat."
          variant="inline"
        />
      ) : null}

      <FakturTable items={items} />
    </section>
  );
}
