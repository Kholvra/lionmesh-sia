"use client";

import { useActionState, useMemo, type ReactNode } from "react";

import { Form, FormField, useTableState } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui/table";
import type { ExceptionPengadaanView } from "@/core/pengadaan";
import { tutupExceptionAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";

type Column<Row> = {
  id: string;
  header: string;
  render: (row: Row) => ReactNode;
  sortValue?: (row: Row) => string | number;
  align?: "left" | "right";
};

const PAGINATION_LABELS = {
  showing: (start: number, end: number, total: number) =>
    `Menampilkan ${start}–${end} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

type Props = {
  exception: readonly ExceptionPengadaanView[];
  produkNama: ReadonlyMap<string, string>;
  bisaTutup: boolean;
  headerTitle?: string;
  headerDescription?: string;
  headerBadge?: string;
};

export function ExceptionList({
  bisaTutup,
  exception,
  headerBadge,
  headerDescription,
  headerTitle,
  produkNama,
}: Props) {
  const columns = useMemo<Column<ExceptionPengadaanView>[]>(() => {
    const kolom: Column<ExceptionPengadaanView>[] = [
      {
        id: "po",
        header: "PO",
        sortValue: (row) => row.poNomor ?? row.poId,
        render: (row) => row.poNomor ?? row.poId,
      },
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => (row.produkId ? (produkNama.get(row.produkId) ?? row.produkId) : ""),
        render: (row) =>
          row.produkId ? (produkNama.get(row.produkId) ?? row.produkId) : "—",
      },
      {
        id: "tipe",
        header: "Tipe",
        sortValue: (row) => row.tipe,
        render: (row) => (row.tipe === "KELEBIHAN_QTY" ? "Kelebihan" : "Selisih"),
      },
      {
        id: "qtyPo",
        header: "Qty PO",
        sortValue: (row) => Number(row.qtyPo),
        render: (row) => row.qtyPo,
      },
      {
        id: "qtyDiterima",
        header: "Qty diterima",
        sortValue: (row) => Number(row.qtyDiterima),
        render: (row) => row.qtyDiterima,
      },
      {
        id: "selisih",
        header: "Selisih",
        sortValue: (row) => Number(row.selisih),
        render: (row) => row.selisih,
      },
    ];
    if (bisaTutup) {
      kolom.push({
        id: "tutup",
        header: "Tutup",
        render: (row) => <TutupForm exceptionId={row.id} />,
      });
    }
    return kolom;
  }, [bisaTutup, produkNama]);

  const table = useTableState(exception, {
    columns,
    emptyMessage: "Tidak ada selisih qty yang menunggu keputusan Purchasing.",
  });

  return (
    <TableCard.Root size="sm">
      {headerTitle ? (
        <TableCard.Header
          badge={headerBadge}
          description={headerDescription}
          title={headerTitle}
        />
      ) : null}
      <Table
        aria-label="Selisih dan kelebihan qty yang menunggu keputusan Purchasing"
        sortDescriptor={
          table.sort
            ? { column: table.sort.columnId, direction: table.sort.direction }
            : null
        }
        onSortChange={(next) =>
          table.onSortChange({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
      >
        <caption className="sr-only">
          Selisih dan kelebihan qty yang menunggu keputusan Purchasing
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align ?? "left"}
              allowsSorting={Boolean(column.sortValue)}
              id={column.id}
              key={column.id}
              label={column.header}
              sortLabel={`Urutkan ${column.header} ${
                table.sort?.columnId === column.id && table.sort.direction === "ascending"
                  ? "menurun"
                  : "menaik"
              }`}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {table.visibleRows.length === 0 ? (
            <TableEmptyState colSpan={columns.length} message={table.emptyMessage} />
          ) : (
            table.visibleRows.map((row) => (
              <Table.Row id={row.id} key={row.id}>
                {columns.map((column) => (
                  <Table.Cell align={column.align ?? "left"} key={column.id}>
                    {column.render(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
      {table.totalItems > 0 ? (
        <TablePagination
          labels={PAGINATION_LABELS}
          onPageChange={table.onPageChange}
          page={table.page}
          pageSize={table.pageSize}
          totalItems={table.totalItems}
        />
      ) : null}
    </TableCard.Root>
  );
}

function TutupForm({ exceptionId }: { exceptionId: string }) {
  const [state, action, pending] = useActionState(
    tutupExceptionAction,
    INITIAL_PENERIMAAN_ACTION_STATE,
  );

  return (
    <Form action={action} className="flex flex-wrap items-center gap-[var(--space-2)]">
      <input name="exception_id" type="hidden" value={exceptionId} />
      <FormField label="Alasan penutupan" name="alasan" required>
        <Input placeholder="Alasan" />
      </FormField>
      <Button busy={pending} size="sm" type="submit" variant="outline">
        Tutup
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}
