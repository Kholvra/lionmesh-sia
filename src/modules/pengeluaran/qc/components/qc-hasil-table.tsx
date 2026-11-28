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

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: HasilQcBaris) => string | number;
  render: (row: HasilQcBaris) => ReactNode;
};

const CAPTION = "Hasil QC per barang dan sisa qty gagal yang belum diretur";
const EMPTY_MESSAGE = "Penerimaan ini belum memuat hasil QC.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function QcHasilTable({ rows }: Props) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.barang,
        render: (row) => row.barang,
      },
      {
        id: "diterima",
        header: "Diterima",
        align: "right",
        sortValue: (row) => Number(row.diterima),
        render: (row) => row.diterima,
      },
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
            <TableEmptyState colSpan={columns.length} message={EMPTY_MESSAGE} />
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
