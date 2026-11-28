"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import type { StatusOption } from "@/components/ui";
import { useTableState } from "@/components/ui/use-table-state";
import { Badge } from "@/components/ui-adopt/badge/badge";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TableErrorState,
  TablePagination,
} from "@/components/ui-adopt/table";
import type { PenerimaanView } from "@/core/pengadaan";
import { PATH_PENERIMAAN } from "../constants";
import { formatTanggalSingkat, STATUS_PENERIMAAN } from "../format";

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
  rows: readonly PenerimaanView[];
  selectedId?: string;
  errorMessage?: string;
};

export function PenerimaanTable({ errorMessage, rows, selectedId }: Props) {
  const router = useRouter();

  const columns = useMemo<Column<PenerimaanView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Button
            className={
              selectedId === row.dokumenId
                ? "!text-[color:var(--brand-700)] hover:!text-[color:var(--brand-700)]"
                : ""
            }
            render={
              <Link
                aria-current={selectedId === row.dokumenId ? "true" : undefined}
                href={`${PATH_PENERIMAAN}?penerimaan=${row.dokumenId}`}
              />
            }
            size="sm"
            variant="link"
          >
            <span>{row.nomor}</span>
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "po",
        header: "PO",
        sortValue: (row) => row.poNomor ?? "",
        render: (row) => row.poNomor ?? "—",
      },
      {
        id: "jenis",
        header: "Jenis",
        sortValue: (row) => row.jenis,
        render: (row) => (row.jenis === "PENUH" ? "Penuh" : "Sebagian"),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className="flex items-center">
            <StatusLabel status={row.status} statuses={STATUS_PENERIMAAN} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    emptyMessage: "Belum ada penerimaan barang.",
  });

  return (
    <TableCard.Root size="md">
      <Table
        aria-label="Daftar penerimaan barang"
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
        <caption className="sr-only">Daftar penerimaan barang</caption>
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
              <Table.Row id={row.dokumenId} key={row.dokumenId}>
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
          onPageChange={table.onPageChange}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}
