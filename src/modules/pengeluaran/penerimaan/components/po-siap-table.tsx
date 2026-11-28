"use client";

import { useMemo } from "react";

import { DataTable, TableActionLink, useTableState, type DataTableColumn } from "@/components/ui";
import type { PoSiapTerima } from "@/core/pengadaan";
import { PATH_PENERIMAAN } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PoSiapTerima[];
};

export function PoSiapTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PoSiapTerima>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <TableActionLink
            href={`${PATH_PENERIMAAN}?po=${row.header.dokumenId}`}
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
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.header.pemasokNama,
        render: (row) => row.header.pemasokNama,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="PO siap diterima"
      columns={columns}
      emptyMessage="Tidak ada PO yang menunggu penerimaan."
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
