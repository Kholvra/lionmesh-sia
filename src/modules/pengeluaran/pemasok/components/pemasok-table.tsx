"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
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
import type { Peran } from "@/lib/auth/types";
import { formatRupiah } from "@/lib/format/money";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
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
  actor?: Peran | null;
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
  actor,
  canManage = false,
  errorMessage,
  rows,
  selectedId,
}: PemasokTableProps) {
  const router = useRouter();

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nama",
        header: "Nama pemasok",
        sortValue: (row) => row.nama,
        render: (row) => (
          <Button
            aria-current={selectedId === row.id ? "true" : undefined}
            className={
              selectedId === row.id
                ? "!text-[color:var(--brand-700)] hover:!text-[color:var(--brand-700)]"
                : ""
            }
            render={<Link href={`${PATH_PEMASOK}?pemasok=${row.id}`} />}
            size="sm"
            variant="link"
          >
            {row.nama}
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "termin",
        header: "Termin",
        align: "right",
        sortValue: (row) => row.termin_hari,
        render: (row) => `${row.termin_hari} hari`,
      },
      {
        id: "toleransi",
        header: "Toleransi",
        align: "right",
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
    <TableCard.Root>
      <TableCard.Header
        badge={`${rows.length} pemasok`}
        contentTrailing={
          canManage ? (
            <Button
              render={<Link href={PATH_PEMASOK} />}
              size="sm"
              variant="link"
            >
              Tambah pemasok
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : undefined
        }
        description={`Aktor: ${labelAktor(actor)}`}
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
            table.visibleRows.map((row) => (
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
