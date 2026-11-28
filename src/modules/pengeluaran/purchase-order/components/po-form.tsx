"use client";

import { Fragment, useActionState, useMemo, useState, type ReactNode } from "react";

import {
  ActionStateNotice,
  Notice,
} from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { DatePickerField } from "@/components/ui-adopt/datepicker";
import { Input } from "@/components/ui-adopt/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui-adopt/table";
import { Form, FormField, useTableState } from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { terbitkanPoAction } from "../actions";
import { hitungTotalPo } from "../baris";
import { INITIAL_PO_ACTION_STATE } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";

export type BarisForm = {
  itemId: string;
  label: string;
  satuan: string;
  qty: string;
  harga: string;
};

type Props = {
  permintaanId: string;
  nomorPermintaan: string;
  pemasokNama: string;
  versi: number;
  tanggal: string;
  ppnPersen: string | null;
  baris: readonly BarisForm[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: BarisForm) => string | number;
  render: (row: BarisForm) => ReactNode;
};

const CAPTION = "Qty boleh disesuaikan; harga satuan mengikuti harga pembanding";
const EMPTY_MESSAGE = "Tidak ada harga pembanding lengkap untuk pemasok ini.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

export function PoForm({
  baris,
  nomorPermintaan,
  pemasokNama,
  permintaanId,
  ppnPersen,
  tanggal,
  versi,
}: Props) {
  const [state, action, pending] = useActionState(
    terbitkanPoAction,
    INITIAL_PO_ACTION_STATE,
  );
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qty));

  const total = hitungTotalPo(
    baris.map((item, index) => ({ qty: qty[index] ?? item.qty, harga: item.harga })),
    ppnPersen ?? "0",
  );

  const kosong = baris.length === 0;

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.label,
        render: (row) => row.label,
      },
      {
        id: "qty",
        header: "Qty",
        render: (row) => {
          const index = baris.findIndex((item) => item.itemId === row.itemId);
          return (
            <>
              <input name="item_id" type="hidden" value={row.itemId} />
              <Input
                aria-label={`Qty ${row.label}`}
                className="w-[8ch]! px-[var(--space-2)]! tabular-nums!"
                defaultValue={row.qty}
                inputMode="decimal"
                name="qty"
                onChange={(event) => {
                  const next = [...qty];
                  next[index] = event.target.value;
                  setQty(next);
                }}
              />
              <span className="ml-[var(--space-2)] text-[color:var(--text-muted)] text-[length:var(--font-size-label)]">{row.satuan}</span>
            </>
          );
        },
      },
      {
        id: "harga",
        header: "Harga net",
        align: "right",
        sortValue: (row) => Number(row.harga),
        render: (row) => formatRupiah(rupiahKeCents(row.harga)),
      },
      {
        id: "jumlah",
        header: "Jumlah",
        align: "right",
        render: (row) => {
          const index = baris.findIndex((item) => item.itemId === row.itemId);
          return formatRupiah(
            rupiahKeCents(
              hitungTotalPo(
                [{ qty: qty[index] ?? row.qty, harga: row.harga }],
                "0",
              ).total,
            ),
          );
        },
      },
    ],
    [baris, qty],
  );
  const table = useTableState(baris);
  const sortDescriptor: TableSortDescriptor | null = table.sort
    ? { column: table.sort.columnId, direction: table.sort.direction }
    : null;
  const showStateRow = table.visibleRows.length === 0;
  const tersembunyi = baris
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !table.visibleRows.some((row) => row.itemId === item.itemId));

  return (
    <Form action={action} className="grid gap-[var(--space-4)]">
      <input name="permintaan_id" type="hidden" value={permintaanId} />
      <input name="versi" type="hidden" value={versi} />

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      {ppnPersen === null ? (
        <Notice tone="error">
          Tarif PPN untuk tanggal ini belum tersedia. Penerbitan PO ditolak sampai
          konfigurasi pajak diisi.
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField id="po-tanggal" label="Tanggal PO" name="tanggal" required>
          <DatePickerField
            defaultValue={tanggal}
            id="po-tanggal"
            name="tanggal"
            required
          />
        </FormField>
        <FormField id="po-pemasok" label="Pemasok" name="pemasok">
          <Input
            defaultValue={pemasokNama}
            id="po-pemasok"
            name="pemasok"
            readOnly
          />
        </FormField>
      </div>

      <p className={common.panelMeta}>
        Permintaan {nomorPermintaan} · harga net dari harga pembanding pemasok
        terpilih, PPN {ppnPersen ?? "—"}%.
      </p>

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
                <Table.Row id={row.itemId} key={row.itemId}>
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

      {tersembunyi.length > 0 ? (
        <div hidden>
          {tersembunyi.map(({ item, index }) => (
            <Fragment key={item.itemId}>
              <input name="item_id" type="hidden" value={item.itemId} />
              <input name="qty" type="hidden" value={qty[index] ?? item.qty} />
            </Fragment>
          ))}
        </div>
      ) : null}

      <p className={common.panelMeta}>
        Net / PPN / Total: {formatRupiah(rupiahKeCents(total.net))} /{" "}
        {formatRupiah(rupiahKeCents(total.ppn))} /{" "}
        {formatRupiah(rupiahKeCents(total.total))}
      </p>

      <div className={common.formActions}>
        <Button
          busy={pending}
          disabled={kosong || ppnPersen === null}
          size="lg"
          type="submit"
          variant="default"
        >
          Terbitkan PO
        </Button>
      </div>
    </Form>
  );
}
