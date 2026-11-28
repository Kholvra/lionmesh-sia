"use client";

import { useMemo, type ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui";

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

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: BarangPo) => string | number;
  render: (row: BarangPo) => ReactNode;
};

const CAPTION = "Barang, qty, harga net, dan PPN per baris PO";
const EMPTY_MESSAGE = "PO ini belum memuat barang.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function DetailBarangPoTable({ rows }: Props) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      {
        id: "qty",
        header: "Qty",
        align: "right",
        sortValue: (row) => Number(row.qty),
        render: (row) => row.qty,
      },
      {
        id: "hargaNet",
        header: "Harga net",
        align: "right",
        sortValue: (row) => Number(row.hargaNet),
        render: (row) => row.hargaNet,
      },
      {
        id: "ppn",
        header: "PPN",
        align: "right",
        sortValue: (row) => Number(row.ppn),
        render: (row) => row.ppn,
      },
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
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;

  return (
    <TableCard.Root size="sm">
      <Table
        aria-label={CAPTION}
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">{CAPTION}</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={
                column.sortValue
                  ? `Urutkan ${column.header} ${
                      sortDescriptor?.column === column.id &&
                      sortDescriptor.direction === "ascending"
                        ? "menurun"
                        : "menaik"
                    }`
                  : undefined
              }
            />
          ))}
        </Table.Header>
        <Table.Body>
          {showStateRow ? (
            <TableEmptyState
              colSpan={columns.length}
              message={EMPTY_MESSAGE}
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
      {!showStateRow && table.totalItems > 0 ? (
        <TablePagination
          labels={PAGINASI}
          onPageChange={table.setPage}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}
