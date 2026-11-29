"use client";

import { useMemo } from "react";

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
    <div>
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
        align: "right",
        render: (row) => row.qtyLulus,
      },
      {
        id: "qty",
        header: "Qty tagih",
        render: (row) => (
          <input
            aria-label={`Qty tagih ${row.label}`}
            className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
            defaultValue={row.qty}
            inputMode="decimal"
            name="qty"
          />
        ),
      },
      {
        id: "hargaDpp",
        header: "Harga DPP",
        render: (row) => (
          <input
            aria-label={`Harga DPP ${row.label}`}
            className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
            defaultValue={row.hargaSatuanDpp}
            inputMode="decimal"
            name="harga_satuan_dpp"
          />
        ),
      },
    ],
    [],
  );
  const tabel = useTableState(baris, {
    columns,
    emptyMessage: "Belum ada barang untuk dikoreksi.",
  });
  const sortDescriptor: TableSortDescriptor | null = tabel.sort
    ? { column: tabel.sort.columnId, direction: tabel.sort.direction }
    : null;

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
      {tabel.visibleRows.length > 0 && tabel.totalItems > 0 ? (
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
    </TableCard.Root>
  );
}
