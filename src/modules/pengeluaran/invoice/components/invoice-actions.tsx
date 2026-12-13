"use client";

import { Fragment, useMemo, useState } from "react";

import {
  DocumentActionForm,
  FormField,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCard,
  TableEmptyState,
  TablePagination,
  type TableSortDescriptor,
} from "@/components/ui/table";
import {
  batalkanInvoiceAction,
  koreksiInvoiceAction,
  sahkanInvoiceAction,
} from "../actions";

type Baris = {
  penerimaanItemId: string;
  label: string;
  qty: string;
  hargaSatuanDpp: string;
  qtyLulus: string;
  satuan: string;
};

type Props = {
  dokumenId: string;
  versi: number;
  status: string;
  ppnNilai: string;
  baris: readonly Baris[];
  bisaSahkan: boolean;
  bisaBatal: boolean;
  bisaKoreksi: boolean;
};

export function InvoiceActions({
  baris,
  bisaBatal,
  bisaKoreksi,
  bisaSahkan,
  dokumenId,
  ppnNilai,
  status,
  versi,
}: Props) {
  if (!bisaSahkan && !bisaBatal && !bisaKoreksi) return null;

  return (
    <div className="grid gap-[var(--space-4)]">
      {bisaSahkan && status === "COCOK" ? (
        <DocumentActionForm
          action={sahkanInvoiceAction}
          buttonVariant="primary"
          documentId={dokumenId}
          label="Sahkan dan akui utang"
          variant="plain"
          version={versi}
        />
      ) : null}

      {bisaKoreksi && status === "SELISIH" ? (
        <KoreksiForm
          baris={baris}
          dokumenId={dokumenId}
          ppnNilai={ppnNilai}
          versi={versi}
        />
      ) : null}

      {bisaBatal && ["COCOK", "SELISIH", "TERCATAT"].includes(status) ? (
        <DocumentActionForm
          action={batalkanInvoiceAction}
          buttonVariant="danger"
          documentId={dokumenId}
          label="Batalkan invoice"
          reasonLabel="Alasan pembatalan"
          reasonPlaceholder="Contoh: invoice ganda dari pemasok"
          variant="reason-required"
          version={versi}
        />
      ) : null}
    </div>
  );
}

function KoreksiForm({
  baris,
  dokumenId,
  ppnNilai,
  versi,
}: {
  baris: readonly Baris[];
  dokumenId: string;
  ppnNilai: string;
  versi: number;
}) {
  return (
    <DocumentActionForm
      action={koreksiInvoiceAction}
      buttonVariant="secondary"
      documentId={dokumenId}
      label="Simpan koreksi dan cocokkan ulang"
      variant="plain"
      version={versi}
    >
      <KoreksiTable baris={baris} />
      <FormField
        helpText="PPN dihitung ulang dari tarif yang berlaku pada tanggal invoice saat koreksi disimpan; nilai di bawah adalah nilai tersimpan sebelum koreksi."
        id="koreksi-ppn"
        label="PPN invoice tersimpan"
        name="ppn_nilai"
        required
      >
        <Input
          defaultValue={ppnNilai}
          id="koreksi-ppn"
          inputMode="decimal"
          name="ppn_nilai"
          readOnly
        />
      </FormField>
    </DocumentActionForm>
  );
}

function KoreksiTable({ baris }: { baris: readonly Baris[] }) {
  const [qty, setQty] = useState<string[]>(() => baris.map((item) => item.qty));
  const [harga, setHarga] = useState<string[]>(() =>
    baris.map((item) => item.hargaSatuanDpp),
  );
  const columns = useMemo<DataTableColumn<Baris>[]>(
    () => [
      {
        id: "barang",
        header: "Barang",
        render: (row) => (
          <>
            {row.label}
            <input
              name="penerimaan_item_id"
              type="hidden"
              value={row.penerimaanItemId}
            />
          </>
        ),
      },
      {
        id: "qtyLulus",
        header: "Qty lulus",
        render: (row) => `${row.qtyLulus} ${row.satuan}`,
      },
      {
        id: "qty",
        header: "Qty tagih",
        render: (row) => (
          <Input
            aria-label={`Qty tagih ${row.label}`}
            className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
            inputMode="decimal"
            name="qty"
            onChange={(event) => {
              const index = baris.findIndex(
                (item) => item.penerimaanItemId === row.penerimaanItemId,
              );
              const next = [...qty];
              next[index] = event.target.value;
              setQty(next);
            }}
            value={
              qty[
                baris.findIndex(
                  (item) => item.penerimaanItemId === row.penerimaanItemId,
                )
              ] ?? row.qty
            }
          />
        ),
      },
      {
        id: "hargaDpp",
        header: "Harga DPP / satuan",
        render: (row) => (
          <Input
            aria-label={`Harga DPP ${row.label}`}
            className="w-[10ch]! px-[var(--space-2)]! tabular-nums!"
            inputMode="decimal"
            name="harga_satuan_dpp"
            onChange={(event) => {
              const index = baris.findIndex(
                (item) => item.penerimaanItemId === row.penerimaanItemId,
              );
              const next = [...harga];
              next[index] = event.target.value;
              setHarga(next);
            }}
            value={
              harga[
                baris.findIndex(
                  (item) => item.penerimaanItemId === row.penerimaanItemId,
                )
              ] ?? row.hargaSatuanDpp
            }
          />
        ),
      },
    ],
    [baris, harga, qty],
  );
  const tabel = useTableState(baris, {
    columns,
    emptyMessage: "Belum ada barang untuk dikoreksi.",
    // Every editable row must submit: pagination would unmount inputs with edits.
    pageSize: Math.max(baris.length, 1),
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;
  const tersembunyi = baris.filter(
    (item) =>
      !tabel.visibleRows.some(
        (row) => row.penerimaanItemId === item.penerimaanItemId,
      ),
  );

  return (
    <TableCard.Root className="min-w-0 max-w-full" size="sm">
      <Table
        aria-label="Koreksi barang invoice"
        onSortChange={(next) =>
          tabel.setSort({
            columnId: String(next.column),
            direction: next.direction,
          })
        }
        sortDescriptor={sortDescriptor}
      >
        <caption className="sr-only">
          Koreksi qty atau harga DPP lalu cocokkan ulang.
        </caption>
        <Table.Header>
          {columns.map((column) => (
            <Table.Head
              align={column.align}
              id={column.id}
              key={column.id}
              label={column.header}
            />
          ))}
        </Table.Header>
        <Table.Body>
          {tabel.visibleRows.length === 0 ? (
            <TableEmptyState
              colSpan={columns.length}
              message={tabel.emptyMessage}
            />
          ) : (
            tabel.visibleRows.map((row) => (
              <Table.Row
                id={row.penerimaanItemId}
                key={row.penerimaanItemId}
              >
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
      {tabel.visibleRows.length > 0 && tabel.totalPages > 1 ? (
        <TablePagination
          labels={{
            showing: (start, end, total) =>
              `Menampilkan ${start}–${end} dari ${total}`,
            previous: "Sebelumnya",
            next: "Berikutnya",
            previousAriaLabel: "Halaman sebelumnya",
            nextAriaLabel: "Halaman berikutnya",
            navAriaLabel: "Navigasi halaman",
          }}
          onPageChange={tabel.onPageChange}
          page={tabel.page}
          pageSize={tabel.pageSize}
          totalItems={tabel.totalItems}
          totalPages={tabel.totalPages}
        />
      ) : null}
      {tersembunyi.length > 0 ? (
        <div hidden>
          {tersembunyi.map((item) => {
            const index = baris.findIndex(
              (row) => row.penerimaanItemId === item.penerimaanItemId,
            );
            return (
              <Fragment key={item.penerimaanItemId}>
                <input
                  name="penerimaan_item_id"
                  type="hidden"
                  value={item.penerimaanItemId}
                />
                <input name="qty" type="hidden" value={qty[index] ?? item.qty} />
                <input
                  name="harga_satuan_dpp"
                  type="hidden"
                  value={harga[index] ?? item.hargaSatuanDpp}
                />
              </Fragment>
            );
          })}
        </div>
      ) : null}
    </TableCard.Root>
  );
}
