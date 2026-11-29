"use client";

import { useMemo } from "react";

import { DataTable, useTableState, type DataTableColumn } from "@/components/ui";

export type BarangRetur = {
  id: string;
  barang: string;
  qty: string;
};

type Props = {
  rows: readonly BarangRetur[];
};

export function ReturDetailBarangTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<BarangRetur>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.barang, render: (row) => row.barang },
      { id: "qty", header: "Qty retur", align: "right", sortValue: (row) => Number(row.qty), render: (row) => row.qty },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Qty retur per barang gagal"
      columns={columns}
      emptyMessage="Retur ini belum memuat barang."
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
