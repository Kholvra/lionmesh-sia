"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { DataTable } from "@/components/ui/data-table";
import type { DataTableColumn } from "@/components/ui/data-table.types";
import { ErrorState } from "@/components/ui/states";
import { useTableState } from "@/components/ui/use-table-state";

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
  caption,
  columns,
  rows,
  emptyMessage,
}: ReportTableProps) {
  const { onPageChange, page, totalItems, visibleRows } = useTableState(rows, {
    initialSort: null,
  });

  const tableColumns = useMemo<DataTableColumn<ReportRow>[]>(
    () =>
      columns.map((column, index) => ({
        id: column.id,
        header: column.header,
        align: column.align,
        render: (row) => row.cells[index]?.text ?? "—",
      })),
    [columns],
  );

  return (
    <DataTable
      caption={caption}
      columns={tableColumns}
      emptyMessage={emptyMessage}
      onPageChange={onPageChange}
      onSortChange={() => undefined}
      page={page}
      rowKey={(row) => row.key}
      rows={visibleRows}
      sort={null}
      totalItems={totalItems}
    />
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
