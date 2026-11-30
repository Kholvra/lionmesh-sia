"use client";

import { Fragment, useActionState, useMemo, useState, type ReactNode } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input, TextArea } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Form, FormField, useTableState } from "@/components/ui";
import { ajukanReturAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";

type Baris = {
  penerimaanItemId: string;
  label: string;
  qtyGagalTersedia: string;
};

type Props = {
  penerimaanId: string;
  baris: readonly Baris[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: Baris) => string | number;
  render: (row: Baris) => ReactNode;
};

const CAPTION = "Isi qty retur per barang; kosongkan baris yang tidak diretur";
const EMPTY_MESSAGE = "Tidak ada qty gagal yang belum diretur.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function ReturForm({ baris, penerimaanId }: Props) {
  const [state, action, pending] = useActionState(
    ajukanReturAction,
    INITIAL_QC_ACTION_STATE,
  );
  const [qty, setQty] = useState<Record<string, string>>({});

  const bisaRetur = baris.filter((item) => Number(item.qtyGagalTersedia) > 0);

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.label,
        render: (row) => row.label,
      },
      {
        id: "tersedia",
        header: "Qty gagal tersedia",
        align: "right",
        sortValue: (row) => Number(row.qtyGagalTersedia),
        render: (row) => row.qtyGagalTersedia,
      },
      {
        id: "qty",
        header: "Qty retur",
        align: "right",
        render: (row) => (
          <>
            <input name="penerimaan_item_id" type="hidden" value={row.penerimaanItemId} />
            <Input
              aria-label={`Qty retur ${row.label}`}
              className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
              inputMode="decimal"
              name="qty"
              onChange={(event) => {
                const nilai = event.target.value;
                setQty((sebelumnya) => ({
                  ...sebelumnya,
                  [row.penerimaanItemId]: nilai,
                }));
              }}
              placeholder="0"
              value={qty[row.penerimaanItemId] ?? ""}
            />
          </>
        ),
      },
    ],
    [qty],
  );
  const tableState = useTableState(bisaRetur);
  const sortDescriptor: TableSortDescriptor | null = tableState.sort
    ? { column: tableState.sort.columnId, direction: tableState.sort.direction }
    : null;
  const showStateRow = tableState.visibleRows.length === 0;
  const tersembunyi = bisaRetur.filter(
    (item) =>
      !tableState.visibleRows.some(
        (row) => row.penerimaanItemId === item.penerimaanItemId,
      ),
  );

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="penerimaan_id" type="hidden" value={penerimaanId} />

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      {bisaRetur.length === 0 ? (
        <p className={common.emptyState}>
          Tidak ada qty gagal yang belum diretur pada penerimaan ini.
        </p>
      ) : (
        <>
          <TableCard.Root size="sm">
            <Table
              aria-label={CAPTION}
              onSortChange={(next) =>
                tableState.setSort({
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
                  tableState.visibleRows.map((row) => (
                    <Table.Row id={row.penerimaanItemId} key={row.penerimaanItemId}>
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
            {!showStateRow && tableState.totalItems > 0 ? (
              <TablePagination
                labels={PAGINASI}
                onPageChange={tableState.setPage}
                page={tableState.page}
                pageSize={tableState.pageSize}
                totalItems={tableState.totalItems}
              />
            ) : null}
          </TableCard.Root>

          {tersembunyi.length > 0 ? (
            <div hidden>
              {tersembunyi.map((item) => (
                <Fragment key={item.penerimaanItemId}>
                  <input
                    name="penerimaan_item_id"
                    type="hidden"
                    value={item.penerimaanItemId}
                  />
                  <input name="qty" type="hidden" value={qty[item.penerimaanItemId] ?? ""} />
                </Fragment>
              ))}
            </div>
          ) : null}

          <FormField
            helpText="Opsional untuk pengajuan, wajib saat Accounting menolak."
            id="retur-alasan"
            label="Alasan retur"
            name="alasan"
          >
            <TextArea
              id="retur-alasan"
              name="alasan"
              placeholder="Contoh: bahan penyok saat pengiriman"
            />
          </FormField>

          <div className={common.formActions}>
            <Button busy={pending} size="lg" type="submit">
              Ajukan retur
            </Button>
          </div>
        </>
      )}
    </Form>
  );
}
