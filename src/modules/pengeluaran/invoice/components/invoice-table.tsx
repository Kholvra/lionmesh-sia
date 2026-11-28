"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import {
  DataTable,
  StatusBadge,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import type { InvoicePemasokView } from "@/core/pengadaan";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import common from "../../permintaan/permintaan.module.css";
import { PATH_INVOICE } from "../constants";
import { STATUS_INVOICE } from "../format";

type Props = {
  rows: readonly InvoicePemasokView[];
  errorMessage?: string;
};

export function InvoiceTable({ errorMessage, rows }: Props) {
  const router = useRouter();
  const columns = useMemo<DataTableColumn<InvoicePemasokView>[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Link
            className={common.tableLink}
            href={`${PATH_INVOICE}?invoice=${row.dokumenId}`}
          >
            {row.nomor}
          </Link>
        ),
      },
      {
        id: "invoice",
        header: "Invoice",
        sortValue: (row) => row.nomorInvoice,
        render: (row) => row.nomorInvoice,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "total",
        header: "Total (DPP + PPN)",
        align: "right",
        sortValue: (row) => Number(rupiahKeCents(row.total)),
        render: (row) => formatRupiah(rupiahKeCents(row.total)),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => (
          <StatusBadge status={row.status} statuses={STATUS_INVOICE} />
        ),
      },
    ],
    [],
  );
  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada invoice pemasok.",
  });

  return (
    <DataTable
      caption="Pilih invoice untuk melihat hasil pencocokan dan pengesahan."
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
      variant="compact"
    />
  );
}
