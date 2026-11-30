import Link from "next/link";

import { Button } from "@/components/ui/button";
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

  if (!profile.peran) {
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
        actions={
          <>
            <Button render={<Link href="/pendapatan/pelanggan" />} size="sm" variant="outline">
              Data pelanggan
            </Button>
            <Button render={<Link href="/pendapatan/ketersediaan" />} size="sm" variant="outline">
              Ketersediaan stok
            </Button>
            {canCreate ? (
              <Button render={<Link href={PATH_PESANAN_BARU} />} size="sm">
                Buat pesanan
              </Button>
            ) : null}
          </>
        }
        breadcrumb={["Siklus Pendapatan", "Pesanan Penjualan"]}
        description="Catat, verifikasi, dan pantau pesanan pelanggan beserta pengecekan exposure terhadap batas kredit."
        title="Pesanan Penjualan"
      />

      <PesananTable error={hasil.error} items={hasil.items} />
    </section>
  );
}
