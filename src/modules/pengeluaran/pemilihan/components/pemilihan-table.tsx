"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  DataTable,
  StatusBadge,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { PermintaanPembelianView } from "@/core/pengadaan";
import { STATUS_PERMINTAAN } from "../../permintaan/format";
import { formatTanggalSingkat } from "../format";
import common from "../../permintaan/permintaan.module.css";
import { PATH_PEMILIHAN } from "../constants";

type Props = {
  rows: readonly PermintaanPembelianView[];
  selectedId?: string;
  errorMessage?: string;
};

export function PemilihanTable({ errorMessage, rows, selectedId }: Props) {
  const router = useRouter();
  const columns = useMemo<DataTableColumn<PermintaanPembelianView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Link
            aria-current={selectedId === row.dokumenId ? "true" : undefined}
            className={`${common.tableLink} ${
              selectedId === row.dokumenId ? common.tableLinkActive : ""
            }`}
            href={`${PATH_PEMILIHAN}?permintaan=${row.dokumenId}`}
          >
            {row.nomor}
          </Link>
        ),
      },
      {
        id: "butuh",
        header: "Butuh",
        sortValue: (row) => row.tanggalButuh,
        render: (row) => formatTanggalSingkat(row.tanggalButuh),
      },
      {
        id: "pemohon",
        header: "Pemohon",
        sortValue: (row) => row.pemohonNama,
        render: (row) => row.pemohonNama,
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className={common.statusCell}>
            <StatusBadge status={row.status} statuses={STATUS_PERMINTAAN} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada permintaan yang disetujui.",
  });

  return (
    <DataTable
      caption="Permintaan yang siap dipilih pemasoknya"
      columns={columns}
      emptyMessage="Belum ada permintaan yang disetujui."
      errorMessage={errorMessage}
      onPageChange={table.onPageChange}
      onRetry={() => router.refresh()}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}
