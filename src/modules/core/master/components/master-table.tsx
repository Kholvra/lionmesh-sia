"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui/use-table-state";

import { StatusMasterBadge } from "./master-status-badge";

export type MasterBaris = {
  id: string;
  kode: string;
  nama: string;
  aktif: boolean;
  [kolom: string]: string | number | boolean;
};

export type MasterKolom = {
  id: string;
  header: string;
  align?: "left" | "right";
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue: (row: MasterBaris) => string | number;
  render: (row: MasterBaris) => ReactNode;
};

type MasterTableProps = {
  caption: string;
  hrefBase: string;
  rows: readonly MasterBaris[];
  kolom: readonly MasterKolom[];
  selectedId?: string;
  emptyMessage: string;
  errorMessage?: string;
};

export function MasterTable({
  caption,
  emptyMessage,
  errorMessage,
  hrefBase,
  kolom,
  rows,
  selectedId,
}: MasterTableProps) {
  const router = useRouter();
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "kode",
        header: "Kode",
        sortValue: (row) => row.kode,
        render: (row) => (
          <Button
            aria-current={selectedId === row.id ? "true" : undefined}
            className={
              selectedId === row.id
                ? "!text-[color:var(--brand-700)] hover:!text-[color:var(--brand-700)]"
                : ""
            }
            render={<Link href={`${hrefBase}?id=${row.id}`} />}
            size="sm"
            variant="link"
          >
            {row.kode}
            <ArrowRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
          </Button>
        ),
      },
      {
        id: "nama",
        header: "Nama",
        sortValue: (row) => row.nama,
        render: (row) => row.nama,
      },
      ...kolom.map<Kolom>((item) => ({
        id: item.id,
        header: item.header,
        align: item.align,
        sortValue: (row) => String(row[item.id] ?? ""),
        render: (row) => (
          <span className={item.align === "right" ? "tabular-nums" : undefined}>
            {String(row[item.id] ?? "—")}
          </span>
        ),
      })),
      {
        id: "status",
        header: "Status",
        sortValue: (row) => (row.aktif ? "aktif" : "nonaktif"),
        render: (row) => (
          <span className="flex items-center">
            <StatusMasterBadge aktif={row.aktif} />
          </span>
        ),
      },
    ],
    [hrefBase, kolom, selectedId],
  );

  const state = useTableState(rows, {
    columns,
    emptyMessage,
    initialSort: { columnId: "kode", direction: "ascending" },
  });

  const sortDescriptor: TableSortDescriptor | null = state.sort
    ? { column: state.sort.columnId, direction: state.sort.direction }
    : null;
  const gagal = errorMessage !== undefined;
  const showPagination = !gagal && !state.isEmpty && state.visibleRows.length > 0;

  return (
    <>
      <TableCard.Root>
      <Table
        aria-label={caption}
        sortDescriptor={sortDescriptor}
        onSortChange={(next) =>
          state.onSortChange({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
      >
        <caption className="sr-only">{caption}</caption>
        <Table.Header>
          {columns.map((column) => {
            const sorted = state.sort?.columnId === column.id;
            return (
              <Table.Head
                align={column.align}
                allowsSorting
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
          {gagal ? (
            <TableErrorState
              colSpan={columns.length}
              message={errorMessage ?? ""}
              onRetry={() => router.refresh()}
              retryLabel="Coba lagi"
            />
          ) : state.visibleRows.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message={state.emptyMessage} />
          ) : (
            state.visibleRows.map((row) => (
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
      </TableCard.Root>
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
    </>
  );
}
