"use client";

import { Fragment, useActionState, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ActionStateNotice, Notice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import { Form, FormField, useTableState } from "@/components/ui";
import { catatQcAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import { formatQty } from "../format";
import { common } from "@/modules/pengeluaran/ui/kelas";

type Baris = {
  id: string;
  label: string;
  qtyDiterima: string;
};

type Props = {
  penerimaanId: string;
  versi: number;
  baris: readonly Baris[];
};

type Kolom = {
  id: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: Baris) => string | number;
  render: (row: Baris) => ReactNode;
};

const CAPTION = "Isi qty yang lulus QC per barang; sisanya dicatat sebagai gagal";
const EMPTY_MESSAGE = "Penerimaan ini belum memuat barang.";
const PAGINASI = {
  showing: (mulai: number, akhir: number, total: number) =>
    `Menampilkan ${mulai}–${akhir} dari ${total}`,
  previous: "Sebelumnya",
  next: "Berikutnya",
  previousAriaLabel: "Halaman sebelumnya",
  nextAriaLabel: "Halaman berikutnya",
  navAriaLabel: "Navigasi halaman",
};

// Same rule as `qc/schema.ts`: non-negative, at most four decimals.
const POLA_QTY = /^\d+(\.\d{1,4})?$/;

function pesanQtyLulus(nilai: string, qtyDiterima: string): string | null {
  const teks = nilai.trim().replace(",", ".");
  if (!POLA_QTY.test(teks)) {
    return "Qty lulus harus angka non-negatif maksimal 4 desimal.";
  }
  const angka = Number(teks);
  if (!Number.isFinite(angka)) return "Qty lulus tidak valid.";
  if (angka > Number(qtyDiterima)) {
    return "Qty lulus tidak boleh melebihi qty diterima.";
  }
  return null;
}

export function QcForm({ baris, penerimaanId, versi }: Props) {
  const [state, action, pending] = useActionState(
    catatQcAction,
    INITIAL_QC_ACTION_STATE,
  );
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qtyDiterima));
  const [sudahCoba, setSudahCoba] = useState(false);

  // The screen keeps this component mounted while another receipt is selected.
  // Without a reset the qty array still belongs to the previous receipt: rows
  // beyond its length fall back to the new qty diterima, validation reads an
  // empty value, and the form refuses to submit with a bogus format error.
  const idBaris = baris.map((item) => item.id).join("|");
  const [idBarisAktif, setIdBarisAktif] = useState(idBaris);
  if (idBarisAktif !== idBaris) {
    setIdBarisAktif(idBaris);
    setQty(baris.map((item) => item.qtyDiterima));
    setSudahCoba(false);
  }

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    baris.forEach((item, index) => {
      const pesan = pesanQtyLulus(
        qty[index] ?? item.qtyDiterima,
        item.qtyDiterima,
      );
      if (pesan) errors[`qty_lulus_${index}`] = pesan;
    });
    return errors;
  }, [baris, qty]);
  const adaError = Object.keys(fieldErrors).length > 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setSudahCoba(true);
    if (adaError) event.preventDefault();
  }

  const columns = useMemo<Kolom[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => row.label,
        render: (row) => row.label,
      },
      {
        id: "qtyDiterima",
        header: "Qty diterima",
        sortValue: (row) => Number(row.qtyDiterima),
        render: (row) => formatQty(row.qtyDiterima),
      },
      {
        id: "qtyLulus",
        header: "Qty lulus",
        render: (row) => {
          const index = baris.findIndex((item) => item.id === row.id);
          return (
            <>
              <input name="penerimaan_item_id" type="hidden" value={row.id} />
              <FormField
                error={sudahCoba ? fieldErrors[`qty_lulus_${index}`] : undefined}
                id={`qc-qty-lulus-${row.id}`}
                label={`Qty lulus ${row.label}`}
                name="qty_lulus"
              >
                <Input
                  className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
                  id={`qc-qty-lulus-${row.id}`}
                  inputMode="decimal"
                  name="qty_lulus"
                  onChange={(event) => {
                    const next = [...qty];
                    next[index] = event.target.value;
                    setQty(next);
                  }}
                  value={qty[index] ?? row.qtyDiterima}
                />
              </FormField>
            </>
          );
        },
      },
      {
        id: "qtyGagal",
        header: "Qty gagal",
        render: (row) => {
          const index = baris.findIndex((item) => item.id === row.id);
          const teks = (qty[index] ?? row.qtyDiterima).trim().replace(",", ".");
          if (!POLA_QTY.test(teks) || !Number.isFinite(Number(teks))) return "—";
          return formatQty((Number(row.qtyDiterima) - Number(teks)).toString());
        },
      },
    ],
    [baris, fieldErrors, qty, sudahCoba],
  );
  const tableState = useTableState(baris);
  const sortDescriptor: TableSortDescriptor | null = tableState.sort
    ? { column: tableState.sort.columnId, direction: tableState.sort.direction }
    : null;
  const showStateRow = tableState.visibleRows.length === 0;
  const tersembunyi = baris
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !tableState.visibleRows.some((row) => row.id === item.id));

  return (
    <Form action={action} className="grid gap-[var(--space-4)]" onSubmit={handleSubmit}>
      <input name="penerimaan_id" type="hidden" value={penerimaanId} />
      <input name="versi" type="hidden" value={versi} />

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
      {sudahCoba && adaError ? (
        <Notice title="Periksa qty lulus berikut sebelum menyimpan:" tone="danger">
          <ul className="m-0 list-disc pl-[var(--space-5)]">
            {Object.entries(fieldErrors).map(([field, pesan]) => (
              <li key={field}>{pesan}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <p className={common.panelMeta}>
        Qty lulus + qty gagal harus sama dengan qty diterima. Qty lulus tidak boleh
        melebihi qty diterima. Hasil QC bersifat final.
      </p>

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
                <Table.Row id={row.id} key={row.id}>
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
          {tersembunyi.map(({ item, index }) => (
            <Fragment key={item.id}>
              <input name="penerimaan_item_id" type="hidden" value={item.id} />
              <input name="qty_lulus" type="hidden" value={qty[index] ?? item.qtyDiterima} />
            </Fragment>
          ))}
        </div>
      ) : null}

      <div className={common.formActions}>
        <Button busy={pending} size="lg" type="submit">
          Catat hasil QC
        </Button>
      </div>
    </Form>
  );
}
