"use client";

import { useActionState, useMemo, useState, Fragment, type ReactNode } from "react";

import { Form, FormField, useTableState } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/datepicker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
} from "@/components/ui/table";
import { formatDesimal } from "@/lib/format/number";
import { catatPenerimaanAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";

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

type Baris = {
  poItemId: string;
  produkId: string;
  label: string;
  qtyPo: string;
  sisa: string;
  satuan: string;
};

type Props = {
  poId: string;
  poNomor: string;
  versiPo: number;
  tanggal: string;
  baris: readonly Baris[];
  gudang: readonly { id: string; nama: string }[];
};

export function TerimaForm({
  baris,
  gudang,
  poId,
  poNomor,
  tanggal,
  versiPo,
}: Props) {
  const [state, action, pending] = useActionState(
    catatPenerimaanAction,
    INITIAL_PENERIMAAN_ACTION_STATE,
  );
  const satuGudang = gudang.length === 1 ? gudang[0] : undefined;
  // The picker only reports on "Terapkan", so the form owns the submitted date.
  const [tanggalTerima, setTanggalTerima] = useState(tanggal);

  const columns = useMemo<Column<Baris>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.label, render: (row) => row.label },
      { id: "qtyPo", header: "Qty PO", sortValue: (row) => Number(row.qtyPo), render: (row) => `${formatDesimal(row.qtyPo)} ${row.satuan}`.trim() },
      { id: "sisa", header: "Sisa", sortValue: (row) => Number(row.sisa), render: (row) => `${formatDesimal(row.sisa)} ${row.satuan}`.trim() },
      {
        id: "qty",
        header: "Qty diterima",
        render: (row) => (
          <>
            <input name="po_item_id" type="hidden" value={row.poItemId} />
            <Input
              aria-label={`Qty diterima ${row.label}`}
              className="w-[10ch] tabular-nums"
              defaultValue={row.sisa}
              inputMode="decimal"
              name="qty"
            />
          </>
        ),
      },
    ],
    [],
  );
  const table = useTableState(baris, {
    columns });
  const tersembunyi = baris.filter(
    (item) => !table.visibleRows.some((row) => row.poItemId === item.poItemId),
  );

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="po_id" type="hidden" value={poId} />
      <input name="versi_po" type="hidden" value={versiPo} />

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="terima-tanggal" label="Tanggal penerimaan" name="tanggal" required>
          <DatePickerField
            id="terima-tanggal"
            name="tanggal"
            onChange={(value) => setTanggalTerima(value ?? "")}
            required
            value={tanggalTerima || null}
          />
        </FormField>

        <FormField id="terima-jenis" label="Jenis penerimaan" name="jenis" required>
          <Select
            defaultSelectedKey="PENUH"
            id="terima-jenis"
            items={[
              { id: "PENUH", label: "Penuh" },
              { id: "SEBAGIAN", label: "Sebagian" },
            ]}
            name="jenis"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </FormField>

        {satuGudang ? (
          <div className="col-span-full">
            <input name="gudang_id" type="hidden" value={satuGudang.id} />
            <p className={common.panelMeta}>Gudang tujuan: {satuGudang.nama}</p>
          </div>
        ) : (
          <FormField id="terima-gudang" label="Gudang tujuan" name="gudang_id" required>
            <Select
              defaultSelectedKey={gudang[0]?.id ?? null}
              id="terima-gudang"
              items={gudang.map((item) => ({
                id: item.id,
                label: item.nama,
              }))}
              name="gudang_id"
              placeholder="Pilih gudang"
            >
              {(item) => <Select.Item {...item} />}
            </Select>
          </FormField>
        )}
      </div>

      <p className={common.panelMeta}>
        PO {poNomor} · qty awal mengikuti sisa PO. Penerimaan penuh dengan qty lebih
        kecil dicatat sebagai selisih.
      </p>

      <TableCard.Root size="sm">
        <Table
          aria-label="Qty diterima per baris PO"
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
          <caption className="sr-only">Qty diterima per baris PO</caption>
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
              <TableEmptyState
                colSpan={columns.length}
                message="PO ini belum memuat barang."
              />
            ) : (
              table.visibleRows.map((row) => (
                <Table.Row id={row.poItemId} key={row.poItemId}>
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

      {tersembunyi.length > 0 ? (
        <div hidden>
          {tersembunyi.map((item) => (
            <Fragment key={item.poItemId}>
              <input name="po_item_id" type="hidden" value={item.poItemId} />
              <input name="qty" type="hidden" value={item.sisa} />
            </Fragment>
          ))}
        </div>
      ) : null}

      <div className={common.formActions}>
        <Button busy={pending} size="lg" type="submit">
          Catat penerimaan
        </Button>
      </div>
    </Form>
  );
}
