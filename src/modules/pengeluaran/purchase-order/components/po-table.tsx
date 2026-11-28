"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  DataTable,
  StatusBadge,
  TableActionLink,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { PurchaseOrderView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { PATH_PO } from "../constants";
import { formatTanggalSingkat, STATUS_PO } from "../format";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  rows: readonly PurchaseOrderView[];
  selectedId?: string;
  errorMessage?: string;
};

export function PoTable({ errorMessage, rows, selectedId }: Props) {
  const router = useRouter();

  const columns = useMemo<DataTableColumn<PurchaseOrderView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <TableActionLink
            aria-current={selectedId === row.dokumenId ? "true" : undefined}
            className={
              selectedId === row.dokumenId
                ? "!text-[color:var(--brand-700)] hover:!text-[color:var(--brand-700)]"
                : ""
            }
            href={`${PATH_PO}?po=${row.dokumenId}`}
            underline
          >
            {row.nomor}
          </TableActionLink>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        sortValue: (row) => Number(row.nominal ?? 0),
        render: (row) =>
          row.nominal === null ? "—" : formatRupiah(rupiahKeCents(row.nominal)),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <span className={common.statusCell}>
            <StatusBadge status={row.status} statuses={STATUS_PO} />
          </span>
        ),
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    emptyMessage: "Belum ada purchase order.",
  });

  return (
    <DataTable
      caption="Daftar purchase order"
      columns={columns}
      emptyMessage={table.emptyMessage}
      errorMessage={errorMessage}
      onPageChange={table.onPageChange}
      onRetry={() => router.refresh()}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.dokumenId}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
    />
  );
}
