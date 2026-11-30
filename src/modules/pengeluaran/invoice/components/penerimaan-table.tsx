"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";

import { useTableState, type DataTableColumn } from "@/components/ui";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import type { PenerimaanSiapInvoice } from "@/core/pengadaan";
import { rowSelectionProps } from "@/modules/pengeluaran/ui/row-navigation";
import { PATH_INVOICE } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PenerimaanSiapInvoice[];
  selectedId?: string;
  headerTitle?: string;
  headerDescription?: string;
  headerBadge?: string;
};

export function PenerimaanTable({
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
      router.push(`${PATH_INVOICE}?penerimaan=${id}`);
    });
  }

  const columns = useMemo<DataTableColumn<PenerimaanSiapInvoice>[]>(
    () => [
      {
        id: "nomor",
        header: "Penerimaan",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <span
            className={
              selectedId === row.header.dokumenId
                ? "font-semibold text-[color:var(--brand-700)]"
                : "font-medium text-[color:var(--text-primary)]"
            }
          >
            {row.header.nomor}
          </span>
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
      {headerTitle ? (
        <TableCard.Header
          badge={headerBadge}
          description={headerDescription}
          title={headerTitle}
        />
      ) : null}
      <Table
        aria-label="Penerimaan siap ditagih"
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
              <Table.Row
                id={row.header.dokumenId}
                key={row.header.dokumenId}
                {...rowSelectionProps(selectedId === row.header.dokumenId, () =>
                  handleSelect(row.header.dokumenId),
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
