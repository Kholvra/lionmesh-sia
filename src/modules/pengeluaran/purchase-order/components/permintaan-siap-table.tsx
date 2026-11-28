"use client";

import Link from "next/link";
import { useMemo } from "react";

import { DataTable, useTableState, type DataTableColumn } from "@/components/ui";
import type { PermintaanPembelianView } from "@/core/pengadaan";
import { PATH_PO } from "../constants";
import { formatTanggalSingkat } from "../format";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  rows: readonly PermintaanPembelianView[];
};

export function PermintaanSiapTable({ rows }: Props) {
  const columns = useMemo<DataTableColumn<PermintaanPembelianView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Link
            className={common.tableLink}
            href={`${PATH_PO}?permintaan=${row.dokumenId}`}
          >
            {row.nomor}
          </Link>
        ),
      },
      {
        id: "tanggalButuh",
        header: "Tanggal butuh",
        sortValue: (row) => row.tanggalButuh,
        render: (row) => formatTanggalSingkat(row.tanggalButuh),
      },
      {
        id: "pemohon",
        header: "Pemohon",
        sortValue: (row) => row.pemohonNama,
        render: (row) => row.pemohonNama,
      },
    ],
    [],
  );
  const table = useTableState(rows);

  return (
    <DataTable
      caption="Permintaan siap diterbitkan menjadi PO"
      columns={columns}
      emptyMessage="Belum ada permintaan yang pemasoknya sudah ditetapkan."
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
