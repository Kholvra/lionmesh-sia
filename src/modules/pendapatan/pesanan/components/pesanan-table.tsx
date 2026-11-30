"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TableActionLink } from "@/modules/pendapatan/shared/table-action-link";
import { PATH_PESANAN } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_PESANAN_OPTIONS, type PesananRingkas } from "../types";

type PesananTableProps = {
  items: PesananRingkas[];
  error: string | null;
  actions?: ReactNode;
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: PesananRingkas) => string | number;
  render: (row: PesananRingkas) => ReactNode;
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

export function PesananTable({ actions, error, items }: PesananTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const cari = searchParams.get("q") ?? "";
  const statusFilter = searchParams.get("status") ?? "SEMUA";

  function updateFilter(nextCari: string, nextStatus: string) {
    const params = new URLSearchParams();
    if (nextCari.trim()) params.set("q", nextCari.trim());
    if (nextStatus && nextStatus !== "SEMUA") params.set("status", nextStatus);

    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `${PATH_PESANAN}?${qs}` : PATH_PESANAN);
    });
  }

  const columns: Kolom[] = [
    {
      id: "nomor",
      header: "Nomor",
      sortValue: (row) => row.nomor,
      render: (row) => (
        <Link
          className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
          href={`${PATH_PESANAN}/${row.id}`}
        >
          {row.nomor}
        </Link>
      ),
    },
    {
      id: "tanggal",
      header: "Tanggal",
      sortValue: (row) => row.tanggal,
      render: (row) => formatTanggal(row.tanggal),
    },
    {
      id: "pelanggan",
      header: "Pelanggan",
      sortValue: (row) => row.pelangganNama,
      render: (row) => (
        <span className="grid gap-[var(--space-1)]">
          <span>{row.pelangganNama}</span>
          <span className="text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)] text-[color:var(--text-muted)]">
            {row.pelangganKode}
          </span>
        </span>
      ),
    },
    {
      id: "termin",
      header: "Termin",
      sortValue: (row) => row.terminHari,
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">{row.terminHari} hari</span>
      ),
    },
    {
      id: "total",
      header: "Total",
      sortValue: (row) => row.total,
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">{formatRupiah(row.total)}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortValue: (row) => row.status,
      render: (row) => (
        <StatusBadge status={row.status} statuses={STATUS_PESANAN_OPTIONS} />
      ),
    },
    {
      id: "aksi",
      header: "Aksi",
      render: (row) => (
        <TableActionLink href={`${PATH_PESANAN}/${row.id}`}>
          Lihat detail
        </TableActionLink>
      ),
    },
  ];

  const table = useTableState(items, {
    columns,
    emptyMessage:
      cari || statusFilter !== "SEMUA"
        ? "Tidak ada pesanan yang sesuai dengan filter pencarian."
        : "Belum ada pesanan penjualan tercatat.",
    initialSort: { columnId: "tanggal", direction: "descending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showError = error !== null;
  const showStateRow = showError || table.visibleRows.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end gap-[var(--space-4)]">
          <label className="grid min-w-72 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Cari nomor atau pelanggan
            <Input
              aria-label="Cari nomor pesanan atau pelanggan"
              defaultValue={cari}
              onChange={(event) => updateFilter(event.target.value, statusFilter)}
              placeholder="Nomor pesanan atau pelanggan..."
              size="sm"
              type="search"
            />
          </label>
          <label className="grid min-w-56 gap-[var(--space-2)] font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
            Status
            <Select
              aria-label="Filter status pesanan"
              items={[
                { id: "SEMUA", label: "Semua status" },
                ...STATUS_PESANAN_OPTIONS.map((option) => ({
                  id: option.value,
                  label: option.label,
                })),
              ]}
              onSelectionChange={(key) =>
                updateFilter(cari, key === null ? "SEMUA" : String(key))
              }
              placeholder="Semua status"
              selectedKey={statusFilter}
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </label>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-[var(--space-3)]">
            {actions}
          </div>
        ) : null}
      </div>

      <TableCard.Root className="mt-[var(--space-4)]" size="sm">
        <TableCard.Header
          badge={`${items.length} pesanan`}
          description="Filter berdasarkan nomor, pelanggan, atau status."
          title="Daftar pesanan"
        />
      <Table
        aria-label="Daftar pesanan penjualan"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">Daftar pesanan penjualan</caption>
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
              message={error ?? ""}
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
    </>
  );
}
