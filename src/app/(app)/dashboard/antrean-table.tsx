"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import type { TindakanAntrean } from "@/core/dashboard";

import { formatWaktu } from "./format";

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: TindakanAntrean) => string | number;
  render: (row: TindakanAntrean) => ReactNode;
};

const CAPTION = "Dokumen yang menunggu tindakan Anda";

export function AntreanTable({
  degradedMessage,
  rows,
}: {
  degradedMessage?: string;
  rows: readonly TindakanAntrean[];
}) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <span className="tabular-nums">
            {row.tautan ? (
              <Link className="focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)] font-semibold text-[color:var(--text-link)] no-underline hover:underline" href={row.tautan}>
                {row.nomor}
              </Link>
            ) : (
              row.nomor
            )}
          </span>
        ),
      },
      {
        id: "jenis",
        header: "Jenis",
        sortValue: (row) => row.jenis,
        render: (row) => row.jenis,
      },
      {
        id: "siklus",
        header: "Siklus",
        sortValue: (row) => row.siklus,
        render: (row) => row.siklus,
      },
      {
        id: "tahap",
        header: "Tahap",
        sortValue: (row) => row.tahap,
        render: (row) => row.tahap,
      },
      {
        id: "menunggu",
        header: "Mulai menunggu",
        align: "right",
        sortValue: (row) => Date.parse(row.mulaiMenunggu),
        render: (row) => (
          <span className="tabular-nums">{formatWaktu(row.mulaiMenunggu)}</span>
        ),
      },
    ],
    [],
  );

  const state = useTableState(rows, {
    columns,
    emptyMessage:
      degradedMessage ??
      "Belum ada dokumen menunggu tindakan. Buat dokumen di siklus terkait untuk mulai.",
    initialSort: { columnId: "menunggu", direction: "ascending" },
  });

  const sortDescriptor: TableSortDescriptor | null = state.sort
    ? { column: state.sort.columnId, direction: state.sort.direction }
    : null;
  const showPagination = !state.isEmpty && state.visibleRows.length > 0;

  return (
    <>
      <TableCard.Root>
      <TableCard.Header title="Menunggu tindakan saya" description="Diurutkan dari dokumen yang paling lama menunggu." />
      <Table
        aria-label={CAPTION}
        sortDescriptor={sortDescriptor}
        onSortChange={(next) =>
          state.onSortChange({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
      >
        <caption className="sr-only">{CAPTION}</caption>
        <Table.Header>
          {columns.map((column) => {
            const sorted = state.sort?.columnId === column.id;
            return (
              <Table.Head
                align={column.align}
                allowsSorting={column.sortValue !== undefined}
                id={column.id}
                key={column.id}
                label={column.header}
                className="uppercase!"
                sortLabel={`Urutkan ${column.header} ${sorted && state.sort?.direction === "ascending" ? "menurun" : "menaik"}`}
              />
            );
          })}
        </Table.Header>
        <Table.Body>
          {state.visibleRows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={state.emptyMessage}
            />
          ) : (
            state.visibleRows.map((row) => (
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
      {showPagination ? (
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
          onPageChange={state.onPageChange}
          page={state.page}
          pageSize={state.pageSize}
          totalItems={state.totalItems}
          totalPages={state.totalPages}
        />
      ) : null}
      </TableCard.Root>
    </>
  );
}
