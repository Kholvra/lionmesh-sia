"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui";
import type { PermintaanPembelianView } from "@/core/pengadaan";
import { PATH_PO } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PermintaanPembelianView[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: PermintaanPembelianView) => string | number;
  render: (row: PermintaanPembelianView) => ReactNode;
};

const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

const EMPTY_MESSAGE =
  "Belum ada permintaan yang pemasoknya sudah ditetapkan.";

export function PermintaanSiapTable({ rows }: Props) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Button
            render={<Link href={`${PATH_PO}?permintaan=${row.dokumenId}`} />}
            size="sm"
            variant="link"
          >
            {row.nomor}
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "tanggalButuh",
        header: "Tanggal butuh",
        sortValue: (row) => row.tanggalButuh,
        render: (row) => formatTanggalSingkat(row.tanggalButuh),
      },
      {
        id: "pemohon",
        header: "Pemohon",
        sortValue: (row) => row.pemohonNama,
        render: (row) => row.pemohonNama,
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
        aria-label="Permintaan siap diterbitkan menjadi PO"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Permintaan siap diterbitkan menjadi PO
        </caption>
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
              <Table.Row id={row.dokumenId} key={row.dokumenId}>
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
