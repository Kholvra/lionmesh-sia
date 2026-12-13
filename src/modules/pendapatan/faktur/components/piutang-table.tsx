"use client";

import { useMemo } from "react";
import Link from "next/link";

import type { DataTableColumn } from "@/components/ui";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PATH_FAKTUR } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import type { PiutangAgingRow } from "../types";
import { STATUS_FAKTUR_OPTIONS } from "../types";

const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

type PiutangTableProps = {
  rows: readonly PiutangAgingRow[];
};

/** Sortable open-receivables table; oldest due date first by default. */
export function PiutangTable({ rows }: PiutangTableProps) {
  const columns = useMemo<DataTableColumn<PiutangAgingRow>[]>(
    () => [
      {
        id: "nomor",
        header: "No. Faktur",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Link
            className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
            href={`${PATH_FAKTUR}/${encodeURIComponent(row.nomor)}`}
          >
            {row.nomor}
          </Link>
        ),
      },
      {
        id: "pelanggan",
        header: "Pelanggan",
        sortValue: (row) => row.pelangganNama,
        render: (row) => row.pelangganNama,
      },
      {
        id: "tanggalFaktur",
        header: "Tanggal Faktur",
        sortValue: (row) => row.tanggalFaktur,
        render: (row) => (
          <span className="whitespace-nowrap">{formatTanggal(row.tanggalFaktur)}</span>
        ),
      },
      {
        id: "jatuhTempo",
        header: "Jatuh Tempo",
        sortValue: (row) => row.jatuhTempo,
        render: (row) => (
          <span className="whitespace-nowrap">{formatTanggal(row.jatuhTempo)}</span>
        ),
      },
      {
        id: "umurHari",
        header: "Umur (Hari)",
        sortValue: (row) => row.umurHari,
        render: (row) => (
          <span className="whitespace-nowrap tabular-nums">{row.umurHari} hari</span>
        ),
      },
      {
        id: "bucket",
        header: "Bucket Umur",
        sortValue: (row) => row.bucketLabel,
        render: (row) => <span className="whitespace-nowrap">{row.bucketLabel}</span>,
      },
      {
        id: "sisaPiutang",
        header: "Sisa Piutang",
        sortValue: (row) => row.sisaPiutang,
        render: (row) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatRupiah(row.sisaPiutang)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <StatusBadge status={row.status} statuses={STATUS_FAKTUR_OPTIONS} />
        ),
      },
    ],
    [],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Tidak ada piutang terbuka per tanggal ini.",
    initialSort: { columnId: "jatuhTempo", direction: "ascending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${rows.length} faktur`}
        description="Rincian faktur piutang terbuka dan pengelompokan umur."
        title="Daftar piutang terbuka"
      />
      <Table
        aria-label="Daftar piutang dan umur faktur"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Daftar piutang dan umur faktur. Klik judul kolom untuk mengurutkan.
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
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell key={column.id}>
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
