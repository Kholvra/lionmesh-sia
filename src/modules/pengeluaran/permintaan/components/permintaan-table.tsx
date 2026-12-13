"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useTransition, type ReactNode } from "react";

import type { StatusOption } from "@/components/ui";
import { useTableState, type TableSort } from "@/components/ui/use-table-state";
import { Badge } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
} from "@/components/ui/table";
import type { PermintaanPembelianView } from "@/core/pengadaan";
import { rowSelectionProps } from "@/modules/pengeluaran/ui/row-navigation";
import { pathPermintaan } from "../constants";
import { formatTanggalSingkat, STATUS_PERMINTAAN } from "../format";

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

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly StatusOption[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  return option ? <Badge color={option.tone}>{option.label}</Badge> : null;
}

type Props = {
  rows: readonly PermintaanPembelianView[];
  selectedId?: string;
  errorMessage?: string;
  /** Trailing header action, for example "Tambah permintaan". */
  action?: ReactNode;
};

export function PermintaanTable({ action, errorMessage, rows, selectedId }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  // Keep sort/page in the URL so selecting a row does not reset the table.
  const [sortColumnId, sortDirectionParam] = (searchParams.get("sort") ?? "").split(":");
  const sortDirection =
    sortDirectionParam === "ascending" || sortDirectionParam === "descending"
      ? sortDirectionParam
      : null;
  const initialSort: TableSort =
    sortColumnId && sortDirection
      ? { columnId: sortColumnId, direction: sortDirection }
      : { columnId: "nomor", direction: "ascending" };
  const initialPage = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  function syncTableQuery(nextSort: TableSort | null, nextPage: number) {
    const params = new URLSearchParams(window.location.search);
    if (nextSort) params.set("sort", `${nextSort.columnId}:${nextSort.direction}`);
    else params.delete("sort");
    if (nextPage > 1) params.set("page", String(nextPage));
    else params.delete("page");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  }

  function handleSelect(id: string) {
    const query = searchParams.toString();
    const href = `${pathPermintaan(id)}${query ? `?${query}` : ""}`;
    startTransition(() => {
      router.push(href);
    });
  }

  const columns = useMemo<Column<PermintaanPembelianView>[]>(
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
        id: "tanggal",
        header: "Butuh",
        sortValue: (row) => row.tanggalButuh,
        render: (row) => formatTanggalSingkat(row.tanggalButuh),
      },
      {
        id: "pemohon",
        header: "Pemohon",
        sortValue: (row) => row.pemohonNama,
        render: (row) => row.pemohonNama,
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className="flex items-center">
            <StatusLabel status={row.status} statuses={STATUS_PERMINTAAN} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada permintaan pembelian.",
    initialPage,
    initialSort,
  });

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${rows.length} permintaan`}
        contentTrailing={action}
        description="Klik baris untuk melihat detail"
        title="Antrean permintaan"
      />
      <Table
        aria-label="Daftar permintaan pembelian"
        selectedKeys={selectedId ? [selectedId] : []}
        selectionBehavior="replace"
        selectionMode="single"
        sortDescriptor={
          table.sort
            ? { column: table.sort.columnId, direction: table.sort.direction }
            : null
        }
        onSortChange={(next) => {
          const sort: TableSort = {
            columnId: String(next.column),
            direction: next.direction,
          };
          table.onSortChange(sort);
          syncTableQuery(sort, 1);
        }}
      >
        <caption className="sr-only">Daftar permintaan pembelian</caption>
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
          {errorMessage ? (
            <TableErrorState
              colSpan={columns.length}
              message={errorMessage}
              onRetry={() => router.refresh()}
              retryLabel="Coba lagi"
            />
          ) : table.visibleRows.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message={table.emptyMessage} />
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
                  <Table.Cell align={column.align ?? "left"} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!errorMessage && table.totalItems > 0 ? (
        <TablePagination
          labels={PAGINATION_LABELS}
          onPageChange={(page) => {
            table.onPageChange(page);
            syncTableQuery(table.sort, page);
          }}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}
