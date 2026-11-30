import Link from "next/link";

import { PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PengirimanTable } from "./components/pengiriman-table";
import { PATH_PENGIRIMAN_BARU } from "./constants";
import { listPengiriman } from "./queries";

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

  if (!cekIzin(profile.peran, "lihat_pengiriman")) {
    return (
      <NoPermissionState
        requiredRole="peran yang berwenang"
        teks="Peran Anda tidak memiliki akses ke daftar pengiriman."
      />
    );
  }

  const items = await listPengiriman(cari, status);

  return (
    <section
      aria-label="Daftar pengiriman dan surat jalan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Terbitkan surat jalan dari pesanan yang telah dialokasikan, konfirmasi pengeluaran stok fisik, dan catat bukti terima pelanggan."
        title="Pengiriman & Surat Jalan"
      />

      <PengirimanTable
        actions={
          <>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/pendapatan/pesanan"
            >
              Pesanan penjualan
            </Link>
            {canCreate ? (
              <Link className={buttonVariants()} href={PATH_PENGIRIMAN_BARU}>
                Buat pengiriman
              </Link>
            ) : null}
          </>
        }
        items={items}
      />
    </section>
  );
}
