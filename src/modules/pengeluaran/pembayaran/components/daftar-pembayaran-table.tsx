"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { PATH_BAYAR } from "../constants";
import { formatTanggalSingkat, STATUS_BAYAR } from "../format";

type PembayaranRow = {
  dokumenId: string;
  nomor: string;
  pemasokNama: string;
  tanggal: string;
  nominal: string;
  status: string;
};

type DaftarPembayaranTableProps = {
  rows: readonly PembayaranRow[];
  selectedId?: string;
};

function StatusLabel({ status }: { status: string }) {
  const option = (STATUS_BAYAR as readonly { value: string; label: string; tone: BadgeTone }[]).find(
    (candidate) => candidate.value === status,
  );
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

/** Interactive row-click table for supplier payments, matching Pemasok. */
export function DaftarPembayaranTable({
  rows,
  selectedId,
}: DaftarPembayaranTableProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function handleSelect(id: string) {
    startTransition(() => {
      router.push(`${PATH_BAYAR}?bayar=${id}`);
    });
  }

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${rows.length} dokumen`}
        description="Klik baris untuk melihat detail pembayaran."
        title="Daftar pembayaran"
      />
      <Table
        aria-label="Daftar pembayaran"
        selectedKeys={selectedId ? [selectedId] : []}
        selectionBehavior="replace"
        selectionMode="single"
      >
        <caption className="sr-only">Daftar pembayaran</caption>
        <Table.Header>
          <Table.Head id="nomor" label="Nomor" />
          <Table.Head id="pemasok" label="Pemasok" />
          <Table.Head id="tanggal" label="Tanggal" />
          <Table.Head id="nominal" label="Nominal" />
          <Table.Head id="status" label="Status" />
        </Table.Header>
        <Table.Body>
          {rows.length === 0 ? (
            <TableEmptyState colSpan={5} message="Belum ada pembayaran." />
          ) : (
            rows.map((row) => {
              const isSelected = selectedId === row.dokumenId;
              return (
                <Table.Row
                  className={
                    isSelected
                      ? "cursor-pointer bg-[var(--bg-selected)] hover:bg-[var(--bg-selected)]"
                      : "cursor-pointer"
                  }
                  id={row.dokumenId}
                  key={row.dokumenId}
                  onClick={() => handleSelect(row.dokumenId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleSelect(row.dokumenId);
                    }
                  }}
                  tabIndex={0}
                >
                  <Table.Cell role="rowheader">
                    <span
                      className={
                        isSelected
                          ? "font-semibold text-[color:var(--brand-700)]"
                          : "font-medium text-[color:var(--text-primary)]"
                      }
                    >
                      {row.nomor}
                    </span>
                  </Table.Cell>
                  <Table.Cell>{row.pemasokNama}</Table.Cell>
                  <Table.Cell>{formatTanggalSingkat(row.tanggal)}</Table.Cell>
                  <Table.Cell className="whitespace-nowrap tabular-nums">
                    {formatRupiah(rupiahKeCents(row.nominal))}
                  </Table.Cell>
                  <Table.Cell>
                    <StatusLabel status={row.status} />
                  </Table.Cell>
                </Table.Row>
              );
            })
          )}
        </Table.Body>
      </Table>
    </TableCard.Root>
  );
}
