"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";

import { useTableState, type DataTableColumn } from "@/components/ui";
import { Badge } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import type { InvoicePemasokView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { rowSelectionProps } from "@/modules/pengeluaran/ui/row-navigation";
import { PATH_INVOICE } from "../constants";
import { statusInvoiceOption } from "../format";

type Props = {
  rows: readonly InvoicePemasokView[];
  selectedId?: string;
  errorMessage?: string;
  headerTitle?: string;
  headerDescription?: string;
  headerBadge?: string;
};

export function InvoiceTable({
  errorMessage,
  headerBadge,
  headerDescription,
  headerTitle,
  rows,
  selectedId,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function handleSelect(id: string) {
    startTransition(() => {
      router.push(`${PATH_INVOICE}?invoice=${id}`);
    });
  }

  const columns = useMemo<DataTableColumn<InvoicePemasokView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <span
            className={
              selectedId === row.dokumenId
                ? "font-semibold text-[color:var(--brand-700)]"
                : "font-medium text-[color:var(--text-primary)]"
            }
          >
            {row.nomor}
          </span>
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
      {headerTitle ? (
        <TableCard.Header
          badge={headerBadge}
          description={headerDescription}
          title={headerTitle}
        />
      ) : null}
      <Table
        aria-label="Daftar invoice pemasok"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        selectedKeys={selectedId ? [selectedId] : []}
        selectionBehavior="replace"
        selectionMode="single"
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
              <Table.Row
                id={row.dokumenId}
                key={row.dokumenId}
                {...rowSelectionProps(selectedId === row.dokumenId, () =>
                  handleSelect(row.dokumenId),
                )}
              >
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
