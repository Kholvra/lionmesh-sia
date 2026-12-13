"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition, type ReactNode } from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui";
import type { PurchaseOrderView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { rowSelectionProps } from "@/modules/pengeluaran/ui/row-navigation";
import { PATH_PO } from "../constants";
import { formatTanggalSingkat, STATUS_PO } from "../format";

type Props = {
  rows: readonly PurchaseOrderView[];
  selectedId?: string;
  errorMessage?: string;
  headerTitle?: string;
  headerDescription?: string;
  headerBadge?: string;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: PurchaseOrderView) => string | number;
  render: (row: PurchaseOrderView) => ReactNode;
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

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly { value: string; label: string; tone: BadgeTone }[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export function PoTable({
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
      router.push(`${PATH_PO}?po=${id}`);
    });
  }

  const columns = useMemo<Kolom[]>(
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
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "total",
        header: "Total",
        sortValue: (row) => Number(row.nominal ?? 0),
        render: (row) =>
          row.nominal === null ? "—" : formatRupiah(rupiahKeCents(row.nominal)),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className="flex items-center">
            <StatusLabel status={row.status} statuses={STATUS_PO} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada purchase order.",
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showError = errorMessage !== undefined;
  const showStateRow = showError || table.visibleRows.length === 0;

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
        aria-label="Daftar purchase order"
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
        <caption className="sr-only">Daftar purchase order</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={
                column.sortValue
                  ? `Urutkan ${column.header} ${
                      sortDescriptor?.column === column.id &&
                      sortDescriptor.direction === "ascending"
                        ? "menurun"
                        : "menaik"
                    }`
                  : undefined
              }
            />
          ))}
        </Table.Header>
        <Table.Body>
          {showError ? (
            <TableErrorState
              colSpan={columns.length}
              message={errorMessage ?? ""}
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
                  <Table.Cell align={column.align} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!showStateRow && table.totalItems > 0 ? (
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
