"use client";

import Link from "next/link";

import { Badge } from "@/components/ui-adopt/badge/badge";
import { buttonVariants } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui/use-table-state";
import type { PeriodeAkuntansiStatus } from "@/core/ledger";
import { formatTanggalWaktu } from "@/lib/format/date";

import { RUTE } from "../../daftar-laporan";
import { STATUS_PERIODE } from "../constants";

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};
const ACTION_LINK_CLASS = buttonVariants({ variant: "outline" });

interface DaftarPeriodeProps {
  rows: readonly PeriodeAkuntansiStatus[];
}

export function DaftarPeriode({ rows }: DaftarPeriodeProps) {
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
      <Table aria-label="Daftar periode akuntansi">
        <caption className="sr-only">Daftar periode akuntansi</caption>
        <Table.Header>
          <Table.Head id="periode" label="Periode" />
          <Table.Head id="status" label="Status" />
          <Table.Head id="aksi" label="Aksi" />
        </Table.Header>
        <Table.Body>
          {visibleRows.length === 0 ? (
            <TableEmptyState
              colSpan={3}
              message="Belum ada periode akuntansi."
            />
          ) : (
            visibleRows.map((row) => {
              const status = STATUS_PERIODE.find(
                (item) => item.value === row.status,
              );

              return (
                <Table.Row id={row.kunci} key={row.kunci}>
                  <Table.Cell>{row.label}</Table.Cell>
                  <Table.Cell>
                    {status ? (
                      <Badge color={status.tone} size="sm" type="color">
                        {status.label}
                      </Badge>
                    ) : null}
                  </Table.Cell>
                  <Table.Cell>
                    {row.status === "kunci" ? (
                      <span className="text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-muted)]">
                        Terkunci
                        {row.dikunciAt
                          ? ` · ${formatTanggalWaktu(row.dikunciAt)}`
                          : ""}
                      </span>
                    ) : row.bulan === 12 ? (
                      <Link className={ACTION_LINK_CLASS} href="#tutup-tahun">
                        Tutup tahun
                      </Link>
                    ) : (
                      <Link
                        className={ACTION_LINK_CLASS}
                        href={RUTE.tutupPeriode(row.kunci)}
                      >
                        Tutup
                      </Link>
                    )}
                  </Table.Cell>
                </Table.Row>
              );
            })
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
