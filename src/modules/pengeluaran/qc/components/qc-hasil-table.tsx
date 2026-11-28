"use client";

import { useMemo } from "react";

import { DataTable, useTableState, type DataTableColumn } from "@/components/ui";

export type HasilQcBaris = {
  id: string;
  barang: string;
  diterima: string;
  lulus: string;
  gagal: string;
  gagalTersedia: string;
};

type Props = {
  rows: readonly HasilQcBaris[];
};

export function QcHasilTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<HasilQcBaris>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.barang, render: (row) => row.barang },
      { id: "diterima", header: "Diterima", align: "right", sortValue: (row) => Number(row.diterima), render: (row) => row.diterima },
      { id: "lulus", header: "Lulus", align: "right", render: (row) => row.lulus },
      { id: "gagal", header: "Gagal", align: "right", render: (row) => row.gagal },
      {
        id: "gagalTersedia",
        header: "Gagal tersedia",
        align: "right",
        sortValue: (row) => Number(row.gagalTersedia),
        render: (row) => row.gagalTersedia,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Hasil QC per barang dan sisa qty gagal yang belum diretur"
      columns={columns}
      emptyMessage="Penerimaan ini belum memuat hasil QC."
      onPageChange={table.onPageChange}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.id}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}
