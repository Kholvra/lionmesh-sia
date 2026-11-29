"use client";

import Link from "next/link";
import { useMemo } from "react";

import { DataTable, type DataTableColumn } from "@/components/ui";
import { useTableState } from "@/components/ui/use-table-state";
import type { TindakanAntrean } from "@/core/dashboard";

import { formatWaktu } from "./format";

export function AntreanTable({
  degradedMessage,
  rows,
}: {
  degradedMessage?: string;
  rows: readonly TindakanAntrean[];
}) {
  const columns = useMemo<DataTableColumn<TindakanAntrean>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <span className="tabular-nums">
            {row.tautan ? (
              <Link className="focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)] font-semibold text-[color:var(--text-link)] no-underline hover:underline" href={row.tautan}>
                {row.nomor}
              </Link>
            ) : (
              row.nomor
            )}
          </span>
        ),
      },
      {
        id: "jenis",
        header: "Jenis",
        sortValue: (row) => row.jenis,
        render: (row) => row.jenis,
      },
      {
        id: "siklus",
        header: "Siklus",
        sortValue: (row) => row.siklus,
        render: (row) => row.siklus,
      },
      {
        id: "tahap",
        header: "Tahap",
        sortValue: (row) => row.tahap,
        render: (row) => row.tahap,
      },
      {
        id: "menunggu",
        header: "Mulai menunggu",
        align: "right",
        sortValue: (row) => Date.parse(row.mulaiMenunggu),
        render: (row) => (
          <span className="tabular-nums">{formatWaktu(row.mulaiMenunggu)}</span>
        ),
      },
    ],
    [],
  );

  const {
    emptyMessage,
    onPageChange,
    onSortChange,
    page,
    sort,
    totalItems,
    visibleRows,
  } = useTableState(rows, {
    columns,
    emptyMessage:
      degradedMessage ??
      "Belum ada dokumen menunggu tindakan. Buat dokumen di siklus terkait untuk mulai.",
    initialSort: { columnId: "menunggu", direction: "ascending" },
  });


  return (
    <DataTable
      caption="Dokumen yang menunggu tindakan Anda"
      columns={columns}
      emptyMessage={emptyMessage}
      onPageChange={onPageChange}
      onSortChange={onSortChange}
      page={page}
      rowKey={(row) => row.dokumenId}
      rows={visibleRows}
      sort={sort}
      totalItems={totalItems}
    />
  );
}
