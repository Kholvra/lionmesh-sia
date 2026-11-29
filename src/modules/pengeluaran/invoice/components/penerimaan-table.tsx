"use client";

import { useMemo } from "react";

import {
  DataTable,
  TableActionLink,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { PenerimaanSiapInvoice } from "@/core/pengadaan";
import { PATH_INVOICE } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PenerimaanSiapInvoice[];
};

export function PenerimaanTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PenerimaanSiapInvoice>[]>(
    () => [
      {
        id: "nomor",
        header: "Penerimaan",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <TableActionLink
            href={`${PATH_INVOICE}?penerimaan=${row.header.dokumenId}`}
            underline
          >
            {row.header.nomor}
          </TableActionLink>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.header.tanggal,
        render: (row) => formatTanggalSingkat(row.header.tanggal),
      },
      {
        id: "gudang",
        header: "Gudang",
        sortValue: (row) => row.header.gudangNama,
        render: (row) => row.header.gudangNama,
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns,
    emptyMessage: "Tidak ada penerimaan yang menunggu invoice.",
  });

  return (
    <DataTable
      caption="Penerimaan dengan QC final yang siap ditagih."
      columns={columns}
      emptyMessage={table.emptyMessage}
      onPageChange={table.onPageChange}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.header.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}
