import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { PageHeader } from "@/components/ui/page-header";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PesananTable } from "./components/pesanan-table";
import { PATH_PESANAN_BARU } from "./constants";
import { listPesanan } from "./queries";

type PesananListScreenProps = {
  profile: Profile;
  cari?: string;
  status?: string;
};

export async function PesananListScreen({
  profile,
  cari,
  status,
}: PesananListScreenProps) {
  const canCreate = cekIzin(profile.peran, "buat_pesanan");

  if (!cekIzin(profile.peran, "lihat_pesanan_penjualan")) {
    return (
      <NoPermissionState
        judul="Akses ditolak"
        requiredRole="pengguna dengan peran aktif"
        teks="Peran Anda tidak memiliki akses ke daftar pesanan penjualan. Hubungi administrator bila akses ini dibutuhkan."
      />
    );
  }

  const hasil = await listPesanan(cari, status);

  return (
    <section
      aria-label="Daftar pesanan penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Catat, verifikasi, dan pantau pesanan pelanggan beserta pengecekan exposure terhadap batas kredit."
        title="Pesanan Penjualan"
      />

      <PesananTable
        actions={
          <>
            <Link className={buttonVariants({ variant: "outline" })} href="/pendapatan/pelanggan">
              Data pelanggan
            </Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/pendapatan/ketersediaan">
              Ketersediaan stok
            </Link>
            {canCreate ? (
              <Link className={buttonVariants()} href={PATH_PESANAN_BARU}>
                Buat pesanan
              </Link>
            ) : null}
          </>
        }
        error={hasil.error}
        items={hasil.items}
      />
    </section>
  );
}
