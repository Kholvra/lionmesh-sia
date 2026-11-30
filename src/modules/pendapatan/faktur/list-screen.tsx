import Link from "next/link";

import { PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { FakturTable } from "./components/faktur-table";
import { PATH_FAKTUR_BARU, PATH_PIUTANG } from "./constants";
import { listFaktur } from "./queries";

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
      <NoPermissionState
        requiredRole="Accounting atau Manajemen"
        teks="Hanya peran Accounting atau Manajemen yang dapat melihat daftar faktur dan piutang penjualan."
      />
    );
  }

  const items = await listFaktur(cari, status);

  return (
    <section
      aria-label="Daftar faktur penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Terbitkan faktur penjualan dari pengiriman yang telah diberangkatkan, catat nomor faktur pajak, dan posting piutang usaha ke buku besar."
        title="Faktur Penjualan"
      />

      <FakturTable
        actions={
          <>
            {canViewPiutang ? (
              <Link
                className={buttonVariants({ variant: "outline" })}
                href={PATH_PIUTANG}
              >
                Daftar piutang & aging
              </Link>
            ) : null}
            {canIssue ? (
              <Link className={buttonVariants()} href={PATH_FAKTUR_BARU}>
                Buat faktur
              </Link>
            ) : null}
          </>
        }
        items={items}
      />
    </section>
  );
}
