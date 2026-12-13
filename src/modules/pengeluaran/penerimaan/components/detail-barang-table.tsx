"use client";

import { useMemo, type ReactNode } from "react";

import { useTableState } from "@/components/ui/use-table-state";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui/table";

type Column<Row> = {
  id: string;
  header: string;
  render: (row: Row) => ReactNode;
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
};

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export type BarangPenerimaan = {
  id: string;
  barang: string;
  qtyPo: string;
  diterima: string;
  lulus: string;
  satuan: string;
};

type Props = {
  rows: readonly BarangPenerimaan[];
};

export function DetailBarangTable({ rows }: Props) {
  const columns = useMemo<Column<BarangPenerimaan>[]>(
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
        sortValue: (row) => Number(row.qtyPo),
        render: (row) => `${row.qtyPo} ${row.satuan}`,
      },
      {
        id: "diterima",
        header: "Diterima",
        sortValue: (row) => Number(row.diterima),
        render: (row) => `${row.diterima} ${row.satuan}`,
      },
      {
        id: "lulus",
        header: "Lulus QC",
        render: (row) => (row.lulus === "Belum" ? row.lulus : `${row.lulus} ${row.satuan}`),
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns });

  return (
    <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
      <Table
        aria-label="Qty diterima dan qty lulus QC per barang"
        sortDescriptor={
          table.sort
            ? { column: table.sort.columnId, direction: table.sort.direction }
            : null
        }
        onSortChange={(next) =>
          table.onSortChange({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
      >
        <caption className="sr-only">Qty diterima dan qty lulus QC per barang</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align ?? "left"}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                table.sort?.columnId === column.id && table.sort.direction === "ascending"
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
              message="Penerimaan ini belum memuat barang."
            />
          ) : (
            table.visibleRows.map((row) => (
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell align={column.align ?? "left"} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {table.totalItems > 0 ? (
        <TablePagination
          labels={PAGINATION_LABELS}
          onPageChange={table.onPageChange}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}
