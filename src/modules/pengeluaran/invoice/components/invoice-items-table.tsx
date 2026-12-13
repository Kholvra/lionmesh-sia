"use client";

import { useMemo } from "react";

import { useTableState, type DataTableColumn } from "@/components/ui";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { formatDesimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";

export type BarisItemInvoice = {
  id: string;
  label: string;
  qty: string;
  qtyLulus: string;
  satuan: string;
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
        sortValue: (row) => Number(row.qty),
        render: (row) => `${formatDesimal(row.qty)} ${row.satuan}`.trim(),
      },
      {
        id: "qtyLulus",
        header: "Qty lulus",
        sortValue: (row) => Number(row.qtyLulus),
        render: (row) => `${formatDesimal(row.qtyLulus)} ${row.satuan}`.trim(),
      },
      {
        id: "hargaDpp",
        header: "Harga DPP / satuan",
        sortValue: (row) => Number(rupiahKeCents(row.hargaSatuanDpp)),
        render: (row) => formatRupiah(rupiahKeCents(row.hargaSatuanDpp)),
      },
      {
        id: "hargaPo",
        header: "Harga PO / satuan",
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
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root className="min-w-0 max-w-full rounded-none bg-transparent shadow-none ring-0" size="sm">
      <Table
        aria-label="Barang pada invoice"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Qty tagih, harga DPP, dan pembanding harga PO.
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                table.sort?.columnId === column.id &&
                table.sort.direction === "ascending"
                  ? "menurun"
                  : "menaik"
              }`}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {table.visibleRows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={table.emptyMessage}
            />
          ) : (
            table.visibleRows.map((row) => (
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell align={column.align} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {table.visibleRows.length > 0 && table.totalItems > 0 ? (
        <TablePagination
          labels={{
            showing: (start, end, total) =>
              `Menampilkan ${start}–${end} dari ${total}`,
            previous: "Sebelumnya",
            next: "Berikutnya",
            previousAriaLabel: "Halaman sebelumnya",
            nextAriaLabel: "Halaman berikutnya",
            navAriaLabel: "Navigasi halaman",
          }}
          onPageChange={table.onPageChange}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
          totalPages={table.totalPages}
        />
      ) : null}
    </TableCard.Root>
  );
}
