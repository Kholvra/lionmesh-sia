"use client";

import { useRouter } from "next/navigation";

import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui/table";
import { ErrorState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};


export interface ReportColumn {
  id: string;
  header: string;
  align?: "left" | "right";
}

export interface ReportCell {
  text: string;
}

export interface ReportRow {
  key: string;
  cells: readonly ReportCell[];
}

interface ReportTableProps {
  title?: string;
  description?: string;
  caption: string;
  columns: readonly ReportColumn[];
  rows: readonly ReportRow[];
  emptyMessage: string;
}

/**
 * Reports are ordered by date or account number, so the sort control stays
 * inert. [INFERENCE] Busy months still pay for client-side paging of every
 * row; server paging is deliberately out of scope for this wave.
 */
export function ReportTable({
  title,
  description,
  caption,
  columns,
  rows,
  emptyMessage,
}: ReportTableProps) {
  const {
    onPageChange,
    page,
    pageSize,
    totalItems,
    totalPages,
    visibleRows,
  } = useTableState(rows, { initialSort: null });

  return (
    <TableCard.Root>
      {title ? (
        <TableCard.Header description={description} title={title} />
      ) : null}
      <Table aria-label={caption}>
        <caption className="sr-only">{caption}</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              id={column.id}
              key={column.id}
              label={column.header}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {visibleRows.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message={emptyMessage} />
          ) : (
            visibleRows.map((row) => (
              <Table.Row id={row.key} key={row.key}>
                {columns.map((column, index) => (
                  <Table.Cell align={column.align} key={column.id}>
                    {row.cells[index]?.text ?? "—"}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {visibleRows.length > 0 && totalItems > 0 ? (
        <TablePagination
          labels={PAGINATION_LABELS}
          onPageChange={onPageChange}
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
          totalPages={totalPages}
        />
      ) : null}
    </TableCard.Root>
  );
}

/** Re-fetches the server-rendered report without a full browser reload. */
export function LaporanError({ teks }: { teks: string }) {
  const router = useRouter();

  return (
    <ErrorState
      judul="Laporan gagal dimuat"
      onRetry={() => router.refresh()}
      teks={teks}
      variant="compact"
    />
  );
}
