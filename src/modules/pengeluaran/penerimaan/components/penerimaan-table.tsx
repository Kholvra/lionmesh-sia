"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  DataTable,
  StatusBadge,
  TableActionLink,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { PenerimaanView } from "@/core/pengadaan";
import { PATH_PENERIMAAN } from "../constants";
import { formatTanggalSingkat, STATUS_PENERIMAAN } from "../format";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  rows: readonly PenerimaanView[];
  selectedId?: string;
  errorMessage?: string;
};

export function PenerimaanTable({ errorMessage, rows, selectedId }: Props) {
  const router = useRouter();

  const columns = useMemo<DataTableColumn<PenerimaanView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <TableActionLink
            aria-current={selectedId === row.dokumenId ? "true" : undefined}
            className={
              selectedId === row.dokumenId
                ? "!text-[color:var(--brand-700)] hover:!text-[color:var(--brand-700)]"
                : ""
            }
            href={`${PATH_PENERIMAAN}?penerimaan=${row.dokumenId}`}
            underline
          >
            {row.nomor}
          </TableActionLink>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "po",
        header: "PO",
        sortValue: (row) => row.poNomor ?? "",
        render: (row) => row.poNomor ?? "—",
      },
      {
        id: "jenis",
        header: "Jenis",
        sortValue: (row) => row.jenis,
        render: (row) => (row.jenis === "PENUH" ? "Penuh" : "Sebagian"),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className={common.statusCell}>
            <StatusBadge status={row.status} statuses={STATUS_PENERIMAAN} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    emptyMessage: "Belum ada penerimaan barang.",
  });

  return (
    <DataTable
      caption="Daftar penerimaan barang"
      columns={columns}
      emptyMessage={table.emptyMessage}
      errorMessage={errorMessage}
      onPageChange={table.onPageChange}
      onRetry={() => router.refresh()}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
    />
  );
}
