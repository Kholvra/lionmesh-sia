"use client";

import { Fragment, useActionState, useMemo, useState } from "react";
import type { FormEvent } from "react";

import {
  ActionStateNotice,
  DataTable,
  Form,
  FormField,
  Input,
  SubmitButton,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { catatQcAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import { formatQty } from "../format";
import common from "../../permintaan/permintaan.module.css";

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

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    baris.forEach((item, index) => {
      const pesan = pesanQtyLulus(qty[index] ?? "", item.qtyDiterima);
      if (pesan) errors[`qty_lulus_${index}`] = pesan;
    });
    return errors;
  }, [baris, qty]);
  const adaError = Object.keys(fieldErrors).length > 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setSudahCoba(true);
    if (adaError) event.preventDefault();
  }

  const columns = useMemo<DataTableColumn<Baris>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.label, render: (row) => row.label },
      {
        id: "qtyDiterima",
        header: "Qty diterima",
        align: "right",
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
                  className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
                  defaultValue={row.qtyDiterima}
                  inputMode="decimal"
                  onChange={(event) => {
                    const next = [...qty];
                    next[index] = event.target.value;
                    setQty(next);
                  }}
                />
              </FormField>
            </>
          );
        },
      },
      {
        id: "qtyGagal",
        header: "Qty gagal",
        align: "right",
        render: (row) => {
          const index = baris.findIndex((item) => item.id === row.id);
          const teks = (qty[index] ?? "").trim().replace(",", ".");
          if (!POLA_QTY.test(teks) || !Number.isFinite(Number(teks))) return "—";
          return formatQty((Number(row.qtyDiterima) - Number(teks)).toString());
        },
      },
    ],
    [baris, fieldErrors, qty, sudahCoba],
  );
  const tableState = useTableState(baris);
  const tersembunyi = baris
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !tableState.visibleRows.some((row) => row.id === item.id));

  return (
    <Form action={action} className="grid gap-[var(--space-4)]" onSubmit={handleSubmit}>
      <input name="penerimaan_id" type="hidden" value={penerimaanId} />
      <input name="versi" type="hidden" value={versi} />

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <p className={common.panelMeta}>
        Qty lulus + qty gagal harus sama dengan qty diterima. Qty lulus tidak boleh
        melebihi qty diterima. Hasil QC bersifat final.
      </p>

      <DataTable
        caption="Isi qty yang lulus QC per barang; sisanya dicatat sebagai gagal"
        columns={columns}
        emptyMessage="Penerimaan ini belum memuat barang."
        onPageChange={tableState.onPageChange}
        onSortChange={tableState.onSortChange}
        page={tableState.page}
        rowKey={(row) => row.id}
        rows={tableState.visibleRows}
        sort={tableState.sort}
        totalItems={tableState.totalItems}
        variant="compact"
      />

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
        <SubmitButton
          busy={pending}
          busyLabel="Menyimpan..."
          size="lg"
        >
          Catat hasil QC
        </SubmitButton>
      </div>
    </Form>
  );
}
