"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition, type ReactNode } from "react";

import { useTableState } from "@/components/ui/use-table-state";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui/table";
import type { PoSiapTerima } from "@/core/pengadaan";
import { rowSelectionProps } from "@/modules/pengeluaran/ui/row-navigation";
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
  selectedId?: string;
  headerTitle?: string;
  headerDescription?: string;
  headerBadge?: string;
};

export function PoSiapTable({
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
      router.push(`${PATH_PENERIMAAN}?po=${id}`);
    });
  }

  const columns = useMemo<Column<PoSiapTerima>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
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
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.header.pemasokNama,
        render: (row) => row.header.pemasokNama,
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns });

  return (
    <TableCard.Root size="sm">
      {headerTitle ? (
        <TableCard.Header
          badge={headerBadge}
          description={headerDescription}
          title={headerTitle}
        />
      ) : null}
      <Table
        aria-label="PO siap diterima"
        selectedKeys={selectedId ? [selectedId] : []}
        selectionBehavior="replace"
        selectionMode="single"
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
              <Table.Row
                id={row.header.dokumenId}
                key={row.header.dokumenId}
                {...rowSelectionProps(selectedId === row.header.dokumenId, () =>
                  handleSelect(row.header.dokumenId),
                )}
              >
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
