"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";

import { useTableState, type DataTableColumn } from "@/components/ui";
import { Badge } from "@/components/ui-adopt/badge/badge";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import type { InvoicePemasokView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { PATH_INVOICE } from "../constants";
import { statusInvoiceOption } from "../format";

type Props = {
  rows: readonly InvoicePemasokView[];
  errorMessage?: string;
};

export function InvoiceTable({ errorMessage, rows }: Props) {
  const router = useRouter();
  const columns = useMemo<DataTableColumn<InvoicePemasokView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Button
            render={<Link href={`${PATH_INVOICE}?invoice=${row.dokumenId}`} />}
            size="sm"
            variant="link"
          >
            {row.nomor}
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "invoice",
        header: "Invoice",
        sortValue: (row) => row.nomorInvoice,
        render: (row) => row.nomorInvoice,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "total",
        header: "Total (DPP + PPN)",
        align: "right",
        sortValue: (row) => Number(rupiahKeCents(row.total)),
        render: (row) => formatRupiah(rupiahKeCents(row.total)),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => {
          const option = statusInvoiceOption(row.status);
          return option ? (
            <Badge color={option.tone} size="sm" type="color">
              {option.label}
            </Badge>
          ) : null;
        },
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada invoice pemasok.",
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root className="min-w-0 max-w-full" size="sm">
      <Table
        aria-label="Daftar invoice pemasok"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Pilih invoice untuk melihat hasil pencocokan dan pengesahan.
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
          {errorMessage !== undefined ? (
            <TableErrorState
              colSpan={columns.length}
              message={errorMessage}
              onRetry={() => router.refresh()}
              retryLabel="Coba lagi"
            />
          ) : table.visibleRows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={table.emptyMessage}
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
      {errorMessage === undefined &&
      table.visibleRows.length > 0 &&
      table.totalItems > 0 ? (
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
