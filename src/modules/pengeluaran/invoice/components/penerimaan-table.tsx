"use client";

import Link from "next/link";
import { useMemo } from "react";

import {
  DataTable,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { PenerimaanSiapInvoice } from "@/core/pengadaan";
import common from "../../permintaan/permintaan.module.css";
import { PATH_INVOICE } from "../constants";
import { formatTanggalSingkat } from "../format";

type Props = {
  rows: readonly PenerimaanSiapInvoice[];
};

export function PenerimaanTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PenerimaanSiapInvoice>[]>(
    () => [
      {
        id: "nomor",
        header: "Penerimaan",
        sortValue: (row) => row.header.nomor,
        render: (row) => (
          <Link
            className={common.tableLink}
            href={`${PATH_INVOICE}?penerimaan=${row.header.dokumenId}`}
          >
            {row.header.nomor}
          </Link>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.header.tanggal,
        render: (row) => formatTanggalSingkat(row.header.tanggal),
      },
      {
        id: "gudang",
        header: "Gudang",
        sortValue: (row) => row.header.gudangNama,
        render: (row) => row.header.gudangNama,
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns,
    emptyMessage: "Tidak ada penerimaan yang menunggu invoice.",
  });

  return (
    <DataTable
      caption="Penerimaan dengan QC final yang siap ditagih."
      columns={columns}
      emptyMessage={table.emptyMessage}
      onPageChange={table.onPageChange}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.header.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}
