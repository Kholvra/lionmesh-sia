"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import type { UtangInvoiceView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { formatTanggalSingkat } from "../format";

type Kolom = {
  id: string;
  header: string;
  sortValue: (row: UtangInvoiceView) => string | number;
  render: (row: UtangInvoiceView) => ReactNode;
  cellClassName?: string;
  isRowHeader?: boolean;
};

type UtangTerbukaTableProps = {
  rows: readonly UtangInvoiceView[];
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

/** Sortable open-debt table; oldest due date first so the next payment is on top. */
export function UtangTerbukaTable({ rows }: UtangTerbukaTableProps) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "invoice",
        header: "Invoice",
        sortValue: (row) => row.nomorInvoice,
        render: (row) => row.nomorInvoice,
        isRowHeader: true,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "jatuh-tempo",
        header: "Jatuh tempo",
        sortValue: (row) => row.jatuhTempo,
        render: (row) => formatTanggalSingkat(row.jatuhTempo),
      },
      {
        id: "sisa",
        header: "Sisa",
        sortValue: (row) => Number(rupiahKeCents(row.sisa)),
        render: (row) => formatRupiah(rupiahKeCents(row.sisa)),
        cellClassName: "whitespace-nowrap tabular-nums",
      },
    ],
    [],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Tidak ada utang yang bisa dibayar.",
    initialSort: { columnId: "jatuh-tempo", direction: "ascending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root size="sm">
      <TableCard.Header badge={`${rows.length} invoice`} title="Utang terbuka" />
      <Table
        aria-label="Utang terbuka"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Invoice berstatus tercatat atau dibayar sebagian. Klik judul kolom
          untuk mengurutkan.
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              allowsSorting
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                sortDescriptor?.column === column.id &&
                sortDescriptor.direction === "ascending"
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
              <Table.Row id={row.invoiceId} key={row.invoiceId}>
                {columns.map((column) => (
                  <Table.Cell
                    className={column.cellClassName}
                    key={column.id}
                    role={column.isRowHeader ? "rowheader" : undefined}
                  >
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {table.totalItems > table.pageSize ? (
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
