"use client";

import { Fragment, useActionState, useMemo } from "react";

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
import { ajukanReturAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";

type Baris = {
  penerimaanItemId: string;
  label: string;
  qtyGagalTersedia: string;
};

type Props = {
  penerimaanId: string;
  baris: readonly Baris[];
};

export function ReturForm({ baris, penerimaanId }: Props) {
  const [state, action, pending] = useActionState(
    ajukanReturAction,
    INITIAL_QC_ACTION_STATE,
  );

  const bisaRetur = baris.filter((item) => Number(item.qtyGagalTersedia) > 0);

  const columns = useMemo<DataTableColumn<Baris>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.label, render: (row) => row.label },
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
              className="w-[10ch] h-[var(--control-height)] px-[var(--space-2)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] tabular-nums"
              inputMode="decimal"
              name="qty"
              placeholder="0"
            />
          </>
        ),
      },
    ],
    [],
  );
  const tableState = useTableState(bisaRetur);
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
          <DataTable
            caption="Isi qty retur per barang; kosongkan baris yang tidak diretur"
            columns={columns}
            emptyMessage="Tidak ada qty gagal yang belum diretur."
            onPageChange={tableState.onPageChange}
            onSortChange={tableState.onSortChange}
            page={tableState.page}
            rowKey={(row) => row.penerimaanItemId}
            rows={tableState.visibleRows}
            sort={tableState.sort}
            totalItems={tableState.totalItems}
            variant="compact"
          />

          {tersembunyi.length > 0 ? (
            <div hidden>
              {tersembunyi.map((item) => (
                <Fragment key={item.penerimaanItemId}>
                  <input
                    name="penerimaan_item_id"
                    type="hidden"
                    value={item.penerimaanItemId}
                  />
                  <input name="qty" type="hidden" value="" />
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
            <textarea
              className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
              id="retur-alasan"
              name="alasan"
              placeholder="Contoh: bahan penyok saat pengiriman"
            />
          </FormField>

          <div className={common.formActions}>
            <SubmitButton
              busy={pending}
              busyLabel="Mengajukan..."
              size="lg"
            >
              Ajukan retur
            </SubmitButton>
          </div>
        </>
      )}
    </Form>
  );
}
