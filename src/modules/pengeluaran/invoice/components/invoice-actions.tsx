"use client";

import { useMemo } from "react";

import {
  DataTable,
  DocumentActionForm,
  FormField,
  Input,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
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
      <FormField id="koreksi-ppn" label="PPN invoice" name="ppn_nilai" required>
        <Input
          defaultValue={ppnNilai}
          id="koreksi-ppn"
          inputMode="decimal"
          name="ppn_nilai"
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

  return (
    <DataTable
      caption="Koreksi qty atau harga DPP lalu cocokkan ulang."
      columns={columns}
      emptyMessage={tabel.emptyMessage}
      onPageChange={tabel.onPageChange}
      onSortChange={tabel.onSortChange}
      page={tabel.page}
      rowKey={(row) => row.penerimaanItemId}
      rows={tabel.visibleRows}
      sort={tabel.sort}
      totalItems={tabel.totalItems}
      variant="compact"
    />
  );
}
