import Link from "next/link";

import { NoPermissionState, PageHeader, TableCard } from "@/components/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { ReturTable } from "./components/retur-table";
import { PATH_RETUR, PATH_RETUR_BARU } from "./constants";
import { listRetur } from "./queries";

type ReturListScreenProps = {
  profile: Profile;
  status?: string;
  cari?: string;
};

const PANEL_CLASS =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";

const FILTER_TABS = [
  { key: "SEMUA", label: "Semua" },
  { key: "DIAJUKAN", label: "Diajukan" },
  { key: "DISETUJUI", label: "Disetujui" },
  { key: "SELESAI", label: "Selesai" },
  { key: "DITOLAK", label: "Ditolak" },
  { key: "DIBATALKAN", label: "Dibatalkan" },
];

export async function ReturListScreen({
  profile,
  status = "SEMUA",
  cari = "",
}: ReturListScreenProps) {
  const canCreate =
    cekIzin(profile.peran, "buat_pesanan") ||
    cekIzin(profile.peran, "buat_pengiriman");
  const canApprove = cekIzin(profile.peran, "setujui_retur_penjualan");
  const canQc = cekIzin(profile.peran, "periksa_qc_barang_retur");
  const canView = cekIzin(profile.peran, "lihat_piutang");

  if (!canCreate && !canApprove && !canQc && !canView) {
    return (
      <section
        aria-label="Daftar retur penjualan"
        className="w-full max-w-[var(--layout-content-max)] mx-auto"
      >
        <div className={PANEL_CLASS}>
          <NoPermissionState
            judul="Akses ditolak"
            requiredRole="Penjualan, Gudang, Accounting, QC, atau Manajemen"
            teks="Anda tidak memiliki izin untuk mengakses daftar retur penjualan."
            variant="compact"
          />
        </div>
      </section>
    );
  }

  const { rows, error } = await listRetur({ status, q: cari });

  return (
    <section
      aria-label="Daftar retur penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        actions={
          canCreate ? (
            <Link className={buttonVariants()} href={PATH_RETUR_BARU}>
              Ajukan retur
            </Link>
          ) : undefined
        }
        description="Pengajuan retur dari faktur pelanggan, persetujuan Accounting, pemeriksaan QC, serta penerbitan kredit memo dan stok masuk."
        title="Retur Penjualan & Kredit Memo"
      />

      <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <nav
          aria-label="Filter status retur"
          className="flex flex-wrap items-center gap-[var(--space-2)]"
        >
          {FILTER_TABS.map((tab) => {
            const active = status === tab.key;
            const href =
              tab.key === "SEMUA"
                ? PATH_RETUR
                : `${PATH_RETUR}?status=${tab.key}${cari ? `&q=${encodeURIComponent(cari)}` : ""}`;
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={buttonVariants({
                  variant: active ? "default" : "outline",
                })}
                href={href}
                key={tab.key}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <form
          action={PATH_RETUR}
          className="flex flex-wrap items-end gap-[var(--space-2)]"
          method="GET"
        >
          {status !== "SEMUA" ? (
            <input name="status" type="hidden" value={status} />
          ) : null}
          <Input
            aria-label="Cari retur"
            defaultValue={cari}
            name="q"
            placeholder="Cari nomor retur / faktur / pelanggan..."
            size="sm"
            type="search"
            wrapperClassName="min-w-60"
          />
          <Button type="submit" variant="outline">
            Cari
          </Button>
        </form>
      </div>

      <TableCard.Root className="mt-[var(--space-4)]" size="sm">
        <TableCard.Header
          badge={`${rows.length} retur`}
          description="Daftar pengajuan retur penjualan dan kredit memo."
          title="Daftar retur penjualan"
        />
        <ReturTable errorMessage={error} rows={rows} />
      </TableCard.Root>
    </section>
  );
}
