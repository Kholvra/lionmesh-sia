"use client";

import { useMemo } from "react";

import { DataTable, StatusBadge, TableActionLink, useTableState, type DataTableColumn } from "@/components/ui";
import type { PenerimaanView } from "@/core/pengadaan";
import { PATH_RETUR } from "../constants";
import { formatTanggalSingkat, STATUS_QC } from "../format";

type Props = {
  rows: readonly PenerimaanView[];
};

export function ReturKandidatTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PenerimaanView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <TableActionLink
            href={`${PATH_RETUR}?penerimaan=${row.dokumenId}`}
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
        id: "statusQc",
        header: "Status QC",
        sortValue: (row) => row.status,
        render: (row) => <StatusBadge status={row.status} statuses={STATUS_QC} />,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Penerimaan dengan hasil QC"
      columns={columns}
      emptyMessage="Belum ada penerimaan yang selesai QC."
      onPageChange={table.onPageChange}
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
