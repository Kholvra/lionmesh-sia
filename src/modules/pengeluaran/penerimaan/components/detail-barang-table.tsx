"use client";

import { useMemo } from "react";

import { DataTable, useTableState, type DataTableColumn } from "@/components/ui";

export type BarangPenerimaan = {
  id: string;
  barang: string;
  qtyPo: string;
  diterima: string;
  lulus: string;
};

type Props = {
  rows: readonly BarangPenerimaan[];
};

export function DetailBarangTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<BarangPenerimaan>[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      {
        id: "qtyPo",
        header: "Qty PO",
        align: "right",
        sortValue: (row) => Number(row.qtyPo),
        render: (row) => row.qtyPo,
      },
      {
        id: "diterima",
        header: "Diterima",
        align: "right",
        sortValue: (row) => Number(row.diterima),
        render: (row) => row.diterima,
      },
      {
        id: "lulus",
        header: "Lulus QC",
        align: "right",
        render: (row) => row.lulus,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Qty diterima dan qty lulus QC per barang"
      columns={columns}
      emptyMessage="Penerimaan ini belum memuat barang."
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
