import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { PembayaranTable } from "./components/pembayaran-table";
import { PATH_PEMBAYARAN_BARU } from "./constants";
import { listPembayaran } from "./queries";
import type { PembayaranRingkas } from "./types";

import { PAGE_CLASS } from "./ui";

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
      <ErrorState
        judul="Akses ditolak"
        teks="Anda tidak memiliki izin untuk mengakses penerimaan pembayaran."
      />
    );
  }

  let items: PembayaranRingkas[];
  try {
    items = await listPembayaran(cari, status);
  } catch {
    return (
      <ErrorState
        judul="Pembayaran gagal dimuat"
        teks="Terjadi kesalahan saat memuat daftar penerimaan pembayaran. Coba muat ulang halaman ini."
      />
    );
  }

  return (
    <section aria-label="Daftar penerimaan pembayaran" className={PAGE_CLASS}>
      <PageHeader
        actions={
          <>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/pendapatan/faktur"
            >
              Faktur Penjualan
            </Link>
            {canCatat ? (
              <Link
                className={buttonVariants({ variant: "default" })}
                href={PATH_PEMBAYARAN_BARU}
              >
                + Catat Pembayaran
              </Link>
            ) : null}
          </>
        }
        breadcrumb={["Siklus Pendapatan", "Penerimaan Pembayaran"]}
        description="Catat pembayaran masuk (Transfer / Giro) dan verifikasi alokasi FIFO ke faktur tertua."
        title="Penerimaan Pembayaran Pelanggan"
      />

      <PembayaranTable items={items} />
    </section>
  );
}
