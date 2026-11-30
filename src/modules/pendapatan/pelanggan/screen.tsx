import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  PageHeader,
} from "@/components/ui";
import type { Profile } from "@/lib/auth/types";
import { cekIzin } from "@/lib/auth/permissions";
import { PelangganDetail } from "./components/pelanggan-detail";
import { PelangganForm } from "./components/pelanggan-form";
import { PelangganTable } from "./components/pelanggan-table";
import { getPelangganPageData } from "./queries";

type PelangganScreenProps = {
  profile: Profile;
  pelangganId?: string;
  mode?: string;
  cari?: string;
  halaman?: number;
};

export async function PelangganScreen({
  profile,
  pelangganId,
  mode,
  cari,
  halaman,
}: PelangganScreenProps) {
  const canManage = cekIzin(profile.peran, "buat_ubah_pelanggan");
  const canManageCredit = cekIzin(profile.peran, "ubah_batas_kredit");

  const bolehBaca = cekIzin(profile.peran, "lihat_master_pelanggan");

  if (!bolehBaca) {
    return (
      <section aria-label="Master pelanggan" className="w-full max-w-[var(--layout-content-max)] mx-auto">
        <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
          <ErrorState
            judul="Akses ditolak"
            teks="Peran Anda tidak memiliki akses ke master pelanggan. Hubungi administrator bila akses ini dibutuhkan."
            variant="compact"
          />
        </div>
      </section>
    );
  }

  const data = await getPelangganPageData(profile, pelangganId, cari, halaman);
  const terpilih = data.terpilih;
  const isModeNew = mode === "new" && canManage;
  const isModeEdit = mode === "edit" && canManage && Boolean(terpilih);

  return (
    <section aria-label="Master Pelanggan" className="w-full max-w-[var(--layout-content-max)] mx-auto">
      <PageHeader
        actions={
          <Button render={<Link href="/pendapatan/pesanan" />} size="sm" variant="outline">
            Pesanan penjualan
            <ArrowRight aria-hidden="true" />
          </Button>
        }
        description="Kelola master pelanggan, ketentuan termin pembayaran, dan pagu batas kredit. Perubahan master hanya berlaku untuk transaksi baru."
        title="Pelanggan"
      />

      <div className="grid grid-cols-12 items-start gap-[var(--space-6)]">
        <section aria-label="Daftar pelanggan" className="min-w-0 col-span-6">
          <PelangganTable
            canManage={canManage}
            errorMessage={data.daftarError ?? undefined}
            halaman={halaman ?? 1}
            items={data.items}
            terpilihId={terpilih?.id}
            total={data.total}
          />
        </section>

        <section aria-label="Detail pelanggan" className="min-w-0 col-span-6">
          <div className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]">
            {data.terpilihError ? (
              <ErrorState
                judul="Detail pelanggan gagal dimuat"
                teks={data.terpilihError}
                variant="compact"
              />
            ) : isModeNew ? (
              <PelangganForm canManageCredit={canManageCredit} mode="new" />
            ) : isModeEdit && terpilih ? (
              <PelangganForm
                canManageCredit={canManageCredit}
                mode="edit"
                pelanggan={terpilih}
              />
            ) : terpilih ? (
              <PelangganDetail
                canManage={canManage}
                canManageCredit={canManageCredit}
                canReadKontak={data.canReadKontak}
                pelanggan={terpilih}
              />
            ) : (
              <EmptyState
                judul="Belum ada pelanggan dipilih"
                teks={'Pilih salah satu pelanggan dari daftar untuk melihat rincian ketentuan penjualan, atau klik "Tambah pelanggan" untuk mendaftarkan pelanggan baru.'}
                variant="compact"
              />
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
