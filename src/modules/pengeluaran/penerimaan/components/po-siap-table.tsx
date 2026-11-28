"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { useTableState } from "@/components/ui/use-table-state";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui-adopt/table";
import type { PoSiapTerima } from "@/core/pengadaan";
import { PATH_PENERIMAAN } from "../constants";
import { formatTanggalSingkat } from "../format";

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

type Props = {
  rows: readonly PoSiapTerima[];
};

export function PoSiapTable({ rows }: Props) {
  const columns = useMemo<Column<PoSiapTerima>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <Button
            render={
              <Link href={`${PATH_PENERIMAAN}?po=${row.header.dokumenId}`} />
            }
            size="sm"
            variant="link"
          >
            <span>{row.header.nomor}</span>
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.header.tanggal,
        render: (row) => formatTanggalSingkat(row.header.tanggal),
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.header.pemasokNama,
        render: (row) => row.header.pemasokNama,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <TableCard.Root size="sm">
      <Table
        aria-label="PO siap diterima"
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
        <caption className="sr-only">PO siap diterima</caption>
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
              message="Tidak ada PO yang menunggu penerimaan."
            />
          ) : (
            table.visibleRows.map((row) => (
              <Table.Row id={row.header.dokumenId} key={row.header.dokumenId}>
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
