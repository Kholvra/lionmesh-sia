"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useTransition, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import type { Pemasok } from "@/core/pemasok";
import { formatRupiah } from "@/lib/format/money";
import { PATH_PEMASOK } from "../constants";
import {
  formatPersen,
  rupiahKeCents,
  STATUS_PEMASOK,
  statusPemasok,
} from "../format";

type PemasokTableProps = {
  rows: readonly Pemasok[];
  selectedId?: string;
  errorMessage?: string;
  canManage?: boolean;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: Pemasok) => string | number;
  render: (row: Pemasok) => ReactNode;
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
    <Badge className="font-semibold" color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export function PemasokTable({
  canManage = false,
  errorMessage,
  rows,
  selectedId,
}: PemasokTableProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function handleSelect(id: string) {
    startTransition(() => {
      router.push(`${PATH_PEMASOK}?pemasok=${id}`);
    });
  }

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nama",
        header: "Nama pemasok",
        sortValue: (row) => row.nama,
        render: (row) => (
          <span
            className={
              selectedId === row.id
                ? "font-semibold text-[color:var(--brand-700)]"
                : "font-medium text-[color:var(--text-primary)]"
            }
          >
            {row.nama}
          </span>
        ),
      },
      {
        id: "termin",
        header: "Termin",
        sortValue: (row) => row.termin_hari,
        render: (row) => `${row.termin_hari} hari`,
      },
      {
        id: "toleransi",
        header: "Toleransi",
        sortValue: (row) => Number(row.toleransi_persen),
        render: (row) =>
          `${formatPersen(row.toleransi_persen)} / ${formatRupiah(
            rupiahKeCents(row.toleransi_nominal),
          )}`,
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => statusPemasok(row.aktif),
        render: (row) => (
          <span className="flex items-center">
            <StatusLabel
              status={statusPemasok(row.aktif)}
              statuses={STATUS_PEMASOK}
            />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada pemasok. Tambahkan pemasok pertama.",
    initialSort: { columnId: "nama", direction: "ascending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showError = errorMessage !== undefined;
  const showStateRow = showError || table.visibleRows.length === 0;

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${rows.length} pemasok`}
        contentTrailing={
          canManage ? (
            <Button
              className="px-0"
              render={<Link href={PATH_PEMASOK} />}
              size="sm"
              variant="link"
            >
              Tambah pemasok
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : undefined
        }
        description="Klik baris untuk melihat detail"
        title="Daftar pemasok"
      />
      <Table
        aria-label="Daftar pemasok"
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
        <caption className="sr-only">Daftar pemasok</caption>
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
            table.visibleRows.map((row) => {
              const isSelected = selectedId === row.id;
              return (
                <Table.Row
                  className={
                    isSelected
                      ? "cursor-pointer bg-[var(--bg-selected)] hover:bg-[var(--bg-selected)]"
                      : "cursor-pointer"
                  }
                  id={row.id}
                  key={row.id}
                  onClick={() => handleSelect(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleSelect(row.id);
                    }
                  }}
                  tabIndex={0}
                >
                  {columns.map((column) => (
                    <Table.Cell align={column.align} key={column.id}>
                      {column.render(row)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })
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
