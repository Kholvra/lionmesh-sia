"use client";

import { useMemo } from "react";

import {
  DataTable,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";

export type BarisItemInvoice = {
  id: string;
  label: string;
  qty: string;
  qtyLulus: string;
  hargaSatuanDpp: string;
  hargaPo: string;
};

export function InvoiceItemsTable({ items }: { items: readonly BarisItemInvoice[] }) {
  const columns = useMemo<DataTableColumn<BarisItemInvoice>[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.label,
        render: (row) => row.label,
      },
      {
        id: "qtyTagih",
        header: "Qty tagih",
        align: "right",
        sortValue: (row) => Number(row.qty),
        render: (row) => row.qty,
      },
      {
        id: "qtyLulus",
        header: "Qty lulus",
        align: "right",
        sortValue: (row) => Number(row.qtyLulus),
        render: (row) => row.qtyLulus,
      },
      {
        id: "hargaDpp",
        header: "Harga DPP",
        align: "right",
        sortValue: (row) => Number(rupiahKeCents(row.hargaSatuanDpp)),
        render: (row) => formatRupiah(rupiahKeCents(row.hargaSatuanDpp)),
      },
      {
        id: "hargaPo",
        header: "Harga PO",
        align: "right",
        sortValue: (row) => Number(rupiahKeCents(row.hargaPo)),
        render: (row) => formatRupiah(rupiahKeCents(row.hargaPo)),
      },
    ],
    [],
  );
  const table = useTableState(items, {
    columns,
    emptyMessage: "Belum ada barang pada invoice ini.",
  });

  return (
    <DataTable
      caption="Qty tagih, harga DPP, dan pembanding harga PO."
      columns={columns}
      emptyMessage={table.emptyMessage}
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
