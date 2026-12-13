"use client";

import { useMemo, useTransition } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import { Badge, type BadgeTone } from "@/components/ui/badge/badge";
import {
  Table,
  TableCard,
  TableEmptyState,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { useTableState } from "@/components/ui/use-table-state";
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

type Kolom = {
  id: string;
  header: string;
  sortValue: (row: PembayaranRow) => string | number;
  render: (row: PembayaranRow) => ReactNode;
  cellClassName?: string;
  isRowHeader?: boolean;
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

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <span
            className={
              selectedId === row.dokumenId
                ? "font-semibold text-[color:var(--brand-700)]"
                : "font-medium text-[color:var(--text-primary)]"
            }
          >
            {row.nomor}
          </span>
        ),
        isRowHeader: true,
      },
      {
        id: "pemasok",
        header: "Pemasok",
        sortValue: (row) => row.pemasokNama,
        render: (row) => row.pemasokNama,
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "nominal",
        header: "Nominal",
        sortValue: (row) => Number(rupiahKeCents(row.nominal)),
        render: (row) => formatRupiah(rupiahKeCents(row.nominal)),
        cellClassName: "whitespace-nowrap tabular-nums",
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => <StatusLabel status={row.status} />,
      },
    ],
    [selectedId],
  );

  const table = useTableState(rows, {
    columns,
    emptyMessage: "Belum ada pembayaran.",
    initialSort: { columnId: "tanggal", direction: "descending" },
  });
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;

  return (
    <TableCard.Root size="sm">
      <TableCard.Header
        badge={`${rows.length} dokumen`}
        description="Klik baris untuk melihat detail pembayaran."
        title="Daftar pembayaran"
      />
      <Table
        aria-label="Daftar pembayaran"
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        selectedKeys={selectedId ? [selectedId] : []}
        selectionBehavior="replace"
        selectionMode="single"
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">Daftar pembayaran</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              allowsSorting
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                sortDescriptor?.column === column.id &&
                sortDescriptor.direction === "ascending"
                  ? "menurun"
                  : "menaik"
              }`}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {table.sortedRows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={table.emptyMessage}
            />
          ) : (
            table.sortedRows.map((row) => {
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
                  {columns.map((column) => (
                    <Table.Cell
                      className={column.cellClassName}
                      key={column.id}
                      role={column.isRowHeader ? "rowheader" : undefined}
                    >
                      {column.render(row)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })
          )}
        </Table.Body>
      </Table>
    </TableCard.Root>
  );
}
