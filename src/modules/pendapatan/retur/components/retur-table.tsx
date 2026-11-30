"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableEmptyState,
  TableErrorState,
} from "@/components/ui/table";
import { PATH_RETUR } from "../constants";
import { formatRupiah, formatTanggal } from "../format";
import { STATUS_RETUR_OPTIONS, type ReturRingkas } from "../types";

type ReturTableProps = {
  rows: ReturRingkas[];
  errorMessage?: string | null;
};

const LINK_CLASS = "font-semibold text-[color:var(--text-link)] no-underline hover:underline";

function StatusLabel({ status }: { status: string }) {
  const option = STATUS_RETUR_OPTIONS.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export function ReturTable({ errorMessage, rows }: ReturTableProps) {
  const router = useRouter();

  return (
    <Table aria-label="Daftar retur penjualan" size="sm">
      <caption className="sr-only">Daftar retur penjualan</caption>
      <Table.Header>
        <Table.Head isRowHeader label="Nomor Retur" />
        <Table.Head label="Tanggal" />
        <Table.Head label="Faktur Asal" />
        <Table.Head label="Pelanggan" />
        <Table.Head align="right" label="Kredit Memo" />
        <Table.Head label="Status" />
      </Table.Header>
      <Table.Body>
        {errorMessage ? (
          <TableErrorState
            colSpan={6}
            description={errorMessage}
            message="Daftar retur penjualan gagal dimuat"
            onRetry={() => router.refresh()}
            retryLabel="Coba lagi"
          />
        ) : rows.length === 0 ? (
          <TableEmptyState
            colSpan={6}
            message="Belum ada dokumen retur penjualan untuk filter saat ini."
          />
        ) : (
          rows.map((row) => (
            <Table.Row id={row.id} key={row.id}>
              <Table.Cell>
                <Link
                  className={LINK_CLASS}
                  href={`${PATH_RETUR}/${encodeURIComponent(row.nomor)}`}
                >
                  {row.nomor}
                </Link>
              </Table.Cell>
              <Table.Cell>{formatTanggal(row.tanggal)}</Table.Cell>
              <Table.Cell>
                <Link
                  className={LINK_CLASS}
                  href={`/pendapatan/faktur/${encodeURIComponent(row.fakturNomor)}`}
                >
                  {row.fakturNomor}
                </Link>
              </Table.Cell>
              <Table.Cell>
                <div>{row.pelangganNama}</div>
                <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)]">
                  {row.pelangganKode}
                </p>
              </Table.Cell>
              <Table.Cell align="right" className="tabular-nums">
                {row.status === "SELESAI"
                  ? formatRupiah(row.totalKreditMemo)
                  : "-"}
              </Table.Cell>
              <Table.Cell>
                <StatusLabel status={row.status} />
              </Table.Cell>
            </Table.Row>
          ))
        )}
      </Table.Body>
    </Table>
  );
}
