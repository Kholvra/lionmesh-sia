import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { ErrorState, NoPermissionState, PageHeader } from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { ReturForm } from "./components/retur-form";
import { PATH_RETUR } from "./constants";
import { listFakturUntukRetur } from "./queries";

type ReturBaruScreenProps = {
  profile: Profile;
};

const PANEL_CLASS =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

export async function ReturBaruScreen({ profile }: ReturBaruScreenProps) {
  const canCreate =
    cekIzin(profile.peran, "buat_pesanan") ||
    cekIzin(profile.peran, "buat_pengiriman");

  if (!canCreate) {
    return (
      <section
        aria-label="Ajukan retur penjualan"
        className="w-full max-w-[var(--layout-content-max)] mx-auto"
      >
        <div className={PANEL_CLASS}>
          <NoPermissionState
            judul="Akses ditolak"
            requiredRole="Penjualan, Gudang, atau Pengiriman"
            teks="Anda tidak memiliki izin untuk mengajukan retur penjualan."
            variant="compact"
          />
        </div>
      </section>
    );
  }

  const { fakturList, error } = await listFakturUntukRetur();

  return (
    <section
      aria-label="Ajukan retur penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        actions={
          <Link className={buttonVariants({ variant: "outline" })} href={PATH_RETUR}>
            Kembali ke Daftar
          </Link>
        }
        breadcrumb={[
          { label: "Siklus Pendapatan" },
          { label: "Retur Penjualan" },
          { label: "Pengajuan Baru" },
        ]}
        description="Pilih faktur penjualan yang sudah diterbitkan dan masukkan jumlah barang yang dikembalikan pelanggan."
        title="Ajukan Retur Penjualan"
      />

      {error ? (
        <div className={PANEL_CLASS}>
          <ErrorState
            judul="Faktur untuk retur gagal dimuat"
            teks={error}
            variant="compact"
          />
        </div>
      ) : (
        <ReturForm fakturList={fakturList} />
      )}
    </section>
  );
}
