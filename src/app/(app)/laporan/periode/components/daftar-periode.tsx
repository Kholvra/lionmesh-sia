"use client";

import Link from "next/link";
import { useMemo } from "react";

import { DataTable } from "@/components/ui/data-table";
import type { DataTableColumn } from "@/components/ui/data-table.types";
import { StatusBadge } from "@/components/ui/status-badge";
import { submitButtonClassName } from "@/components/ui/submit-button";
import { useTableState } from "@/components/ui/use-table-state";
import type { PeriodeAkuntansiStatus } from "@/core/ledger";
import { formatTanggalWaktu } from "@/lib/format/date";

import { RUTE } from "../../daftar-laporan";
import { STATUS_PERIODE } from "../constants";

interface DaftarPeriodeProps {
  rows: readonly PeriodeAkuntansiStatus[];
}

export function DaftarPeriode({ rows }: DaftarPeriodeProps) {
  const { onPageChange, page, totalItems, visibleRows } = useTableState(rows, {
    initialSort: null,
  });

  const columns = useMemo<DataTableColumn<PeriodeAkuntansiStatus>[]>(
    () => [
      {
        id: "periode",
        header: "Periode",
        render: (row) => row.label,
      },
      {
        id: "status",
        header: "Status",
        render: (row) => (
          <StatusBadge status={row.status} statuses={STATUS_PERIODE} />
        ),
      },
      {
        id: "aksi",
        header: "Aksi",
        render: (row) => {
          if (row.status === "kunci") {
            return (
              <span className="text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-muted)]">
                Terkunci
                {row.dikunciAt
                  ? ` · ${formatTanggalWaktu(row.dikunciAt)}`
                  : ""}
              </span>
            );
          }

          if (row.bulan === 12) {
            return (
              <Link
                className={submitButtonClassName({ variant: "secondary" })}
                href="#tutup-tahun"
              >
                Tutup tahun
              </Link>
            );
          }

          return (
            <Link
              className={submitButtonClassName({ variant: "secondary" })}
              href={RUTE.tutupPeriode(row.kunci)}
            >
              Tutup
            </Link>
          );
        },
      },
    ],
    [],
  );

  return (
    <DataTable
      caption="Daftar periode akuntansi"
      columns={columns}
      emptyMessage="Belum ada periode akuntansi."
      onPageChange={onPageChange}
      onSortChange={() => undefined}
      page={page}
      rowKey={(row) => row.kunci}
      rows={visibleRows}
      sort={null}
      totalItems={totalItems}
    />
  );
}
