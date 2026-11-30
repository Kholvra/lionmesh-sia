import Link from "next/link";

import { NoPermissionState, PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { TableCardHeader, TableCardRoot } from "@/components/ui/table";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { FilterToolbar } from "@/modules/pendapatan/shared/filter-toolbar";
import { ReturTable } from "./components/retur-table";
import { PATH_RETUR, PATH_RETUR_BARU } from "./constants";
import { listRetur } from "./queries";

type ReturListScreenProps = {
  profile: Profile;
  status?: string;
  cari?: string;
};

const FILTER_OPTIONS = [
  { id: "SEMUA", label: "Semua status" },
  { id: "DIAJUKAN", label: "Diajukan" },
  { id: "DISETUJUI", label: "Disetujui" },
  { id: "SELESAI", label: "Selesai" },
  { id: "DITOLAK", label: "Ditolak" },
  { id: "DIBATALKAN", label: "Dibatalkan" },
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
      <NoPermissionState
        judul="Akses ditolak"
        requiredRole="Penjualan, Gudang, Accounting, QC, atau Manajemen"
        teks="Anda tidak memiliki izin untuk mengakses daftar retur penjualan."
      />
    );
  }

  const { rows, error } = await listRetur({ status, q: cari });

  return (
    <section
      aria-label="Daftar retur penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Pengajuan retur dari faktur pelanggan, persetujuan Accounting, pemeriksaan QC, serta penerbitan kredit memo dan stok masuk."
        title="Retur Penjualan & Kredit Memo"
      />

      <FilterToolbar
        actionPath={PATH_RETUR}
        actions={
          canCreate ? (
            <Link className={buttonVariants()} href={PATH_RETUR_BARU}>
              Ajukan retur
            </Link>
          ) : undefined
        }
        searchLabel="Cari retur"
        searchPlaceholder="Nomor retur, faktur, atau pelanggan..."
        searchValue={cari}
        selectLabel="Status"
        selectOptions={FILTER_OPTIONS}
        selectParamName="status"
        selectValue={status}
      />

      <TableCardRoot className="mt-[var(--space-4)]" size="sm">
        <TableCardHeader
          badge={`${rows.length} retur`}
          description="Daftar pengajuan retur penjualan dan kredit memo."
          title="Daftar retur penjualan"
        />
        <ReturTable errorMessage={error} rows={rows} />
      </TableCardRoot>
    </section>
  );
}
