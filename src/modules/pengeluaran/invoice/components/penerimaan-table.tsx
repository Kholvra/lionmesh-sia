"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";

import { useTableState, type DataTableColumn } from "@/components/ui";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import type { PenerimaanSiapInvoice } from "@/core/pengadaan";
import { PATH_INVOICE } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PenerimaanSiapInvoice[];
};

export function PenerimaanTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PenerimaanSiapInvoice>[]>(
    () => [
      {
        id: "nomor",
        header: "Penerimaan",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <Button
            render={
              <Link href={`${PATH_INVOICE}?penerimaan=${row.header.dokumenId}`} />
            }
            size="sm"
            variant="link"
          >
            {row.header.nomor}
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
        id: "gudang",
        header: "Gudang",
        sortValue: (row) => row.header.gudangNama,
        render: (row) => row.header.gudangNama,
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns,
    emptyMessage: "Tidak ada penerimaan yang menunggu invoice.",
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root className="min-w-0 max-w-full" size="sm">
      <Table
        aria-label="Penerimaan siap ditagih"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Penerimaan dengan QC final yang siap ditagih.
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
              <Table.Row id={row.header.dokumenId} key={row.header.dokumenId}>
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
