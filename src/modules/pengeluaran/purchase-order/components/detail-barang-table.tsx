"use client";

import { useMemo } from "react";

import { DataTable, useTableState, type DataTableColumn } from "@/components/ui";

export type BarangPo = {
  id: string;
  barang: string;
  qty: string;
  hargaNet: string;
  ppn: string;
  jumlah: string;
};

type Props = {
  rows: readonly BarangPo[];
};

export function DetailBarangPoTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<BarangPo>[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      { id: "qty", header: "Qty", align: "right", sortValue: (row) => Number(row.qty), render: (row) => row.qty },
      {
        id: "hargaNet",
        header: "Harga net",
        align: "right",
        sortValue: (row) => Number(row.hargaNet),
        render: (row) => row.hargaNet,
      },
      { id: "ppn", header: "PPN", align: "right", sortValue: (row) => Number(row.ppn), render: (row) => row.ppn },
      {
        id: "jumlah",
        header: "Jumlah",
        align: "right",
        sortValue: (row) => Number(row.jumlah),
        render: (row) => row.jumlah,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Barang, qty, harga net, dan PPN per baris PO"
      columns={columns}
      emptyMessage="PO ini belum memuat barang."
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
