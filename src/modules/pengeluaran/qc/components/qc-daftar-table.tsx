"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { Badge, type BadgeTone } from "@/components/ui-adopt/badge/badge";
import { Button } from "@/components/ui-adopt/button";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { useTableState } from "@/components/ui";
import type { PenerimaanView } from "@/core/pengadaan";
import { PATH_QC } from "../constants";
import { formatTanggalSingkat, STATUS_QC } from "../format";

type Props = {
  rows: readonly PenerimaanView[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: PenerimaanView) => string | number;
  render: (row: PenerimaanView) => ReactNode;
};

const CAPTION = "Penerimaan yang menunggu atau memiliki hasil QC";
const EMPTY_MESSAGE = "Belum ada penerimaan untuk diperiksa.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

function StatusLabel({
  status,
  statuses,
}: {
  status: string;
  statuses: readonly { value: string; label: string; tone: BadgeTone }[];
}) {
  const option = statuses.find((candidate) => candidate.value === status);
  if (!option) return null;
  return (
    <Badge color={option.tone} size="sm" type="color">
      {option.label}
    </Badge>
  );
}

export function QcDaftarTable({ rows }: Props) {
  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "nomor",
        header: "Nomor",
        sortValue: (row) => row.nomor,
        render: (row) => (
          <Button
            render={<Link href={`${PATH_QC}?penerimaan=${row.dokumenId}`} />}
            size="sm"
            variant="link"
          >
            {row.nomor}
            <ArrowRight aria-hidden="true" />
          </Button>
        ),
      },
      {
        id: "tanggal",
        header: "Tanggal",
        sortValue: (row) => row.tanggal,
        render: (row) => formatTanggalSingkat(row.tanggal),
      },
      {
        id: "po",
        header: "PO",
        sortValue: (row) => row.poNomor ?? "",
        render: (row) => row.poNomor ?? "—",
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.status,
        render: (row) => <StatusLabel status={row.status} statuses={STATUS_QC} />,
      },
    ],
    [],
  );
  const table = useTableState(rows);
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;

  return (
    <TableCard.Root size="sm">
      <Table
        aria-label={CAPTION}
        onSortChange={(next) =>
          table.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">{CAPTION}</caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={
                column.sortValue
                  ? `Urutkan ${column.header} ${
                      sortDescriptor?.column === column.id &&
                      sortDescriptor.direction === "ascending"
                        ? "menurun"
                        : "menaik"
                    }`
                  : undefined
              }
            />
          ))}
        </Table.Header>
        <Table.Body>
          {showStateRow ? (
            <TableEmptyState colSpan={columns.length} message={EMPTY_MESSAGE} />
          ) : (
            table.visibleRows.map((row) => (
              <Table.Row id={row.dokumenId} key={row.dokumenId}>
                {columns.map((column) => (
                  <Table.Cell align={column.align} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {!showStateRow && table.totalItems > 0 ? (
        <TablePagination
          labels={PAGINASI}
          onPageChange={table.setPage}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}
