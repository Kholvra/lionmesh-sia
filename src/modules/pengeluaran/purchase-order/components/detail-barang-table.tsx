"use client";

import { useMemo, type ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui";

export type BarangPo = {
  id: string;
  barang: string;
  qty: string;
  satuan: string;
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

const CAPTION = "Barang, qty, satuan, harga net per satuan, dan PPN per baris PO";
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
        sortValue: (row) => Number(row.qty),
        render: (row) => `${row.qty} ${row.satuan}`,
      },
      {
        id: "hargaNet",
        header: "Harga net / satuan",
        sortValue: (row) => Number(row.hargaNet),
        render: (row) => row.hargaNet,
      },
      {
        id: "ppn",
        header: "PPN",
        sortValue: (row) => Number(row.ppn),
        render: (row) => row.ppn,
      },
      {
        id: "jumlah",
        header: "Jumlah",
        sortValue: (row) => Number(row.jumlah),
        render: (row) => row.jumlah,
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;

  return (
    <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
      <div className="w-full min-w-0 overflow-x-auto">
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
                    <Table.Cell
                      align={column.align}
                      className={column.id === "barang" ? undefined : "whitespace-nowrap"}
                      key={column.id}
                    >
                      {column.render(row)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
      </div>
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
