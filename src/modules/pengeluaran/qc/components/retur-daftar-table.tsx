"use client";

import Link from "next/link";
import { useMemo } from "react";

import { DataTable, StatusBadge, useTableState, type DataTableColumn } from "@/components/ui";
import type { ReturPemasokView } from "@/core/pengadaan";
import { PATH_RETUR } from "../constants";
import { STATUS_RETUR } from "../format";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  rows: readonly ReturPemasokView[];
};

export function ReturDaftarTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<ReturPemasokView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Link
            className={common.tableLink}
            href={`${PATH_RETUR}?retur=${row.dokumenId}`}
          >
            {row.nomor}
          </Link>
        ),
      },
      {
        id: "penerimaan",
        header: "Penerimaan",
        sortValue: (row) => row.penerimaanNomor ?? "",
        render: (row) => row.penerimaanNomor ?? "—",
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => <StatusBadge status={row.status} statuses={STATUS_RETUR} />,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Daftar retur pemasok"
      columns={columns}
      emptyMessage="Belum ada retur pemasok."
      onPageChange={table.onPageChange}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}
