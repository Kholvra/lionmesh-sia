import Link from "next/link";

import { PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PembayaranTable } from "./components/pembayaran-table";
import { PATH_PEMBAYARAN_BARU } from "./constants";
import { listPembayaran } from "./queries";

type PembayaranListScreenProps = {
  profile: Profile;
  cari?: string;
  status?: string;
};

export async function PembayaranListScreen({
  profile,
  cari,
  status,
}: PembayaranListScreenProps) {
  const canCatat = cekIzin(profile.peran, "catat_pembayaran_piutang");
  const canVerifikasi = cekIzin(profile.peran, "verifikasi_pembayaran_piutang");
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canCatat && !canVerifikasi && !canViewPiutang) {
    return (
      <NoPermissionState
        requiredRole="Finance, Accounting, atau Manajemen"
        teks="Hanya peran Finance, Accounting, atau Manajemen yang dapat mengakses penerimaan pembayaran."
      />
    );
  }

  const items = await listPembayaran(cari, status);

  return (
    <section
      aria-label="Daftar penerimaan pembayaran"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Catat pembayaran masuk (Transfer / Giro) oleh Finance dan lakukan verifikasi alokasi FIFO ke faktur tertua oleh Accounting."
        title="Penerimaan Pembayaran Pelanggan"
      />

      <PembayaranTable
        actions={
          <>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/pendapatan/faktur"
            >
              Faktur penjualan
            </Link>
            {canCatat ? (
              <Link className={buttonVariants()} href={PATH_PEMBAYARAN_BARU}>
                Catat pembayaran
              </Link>
            ) : null}
          </>
        }
        items={items}
      />
    </section>
  );
}
