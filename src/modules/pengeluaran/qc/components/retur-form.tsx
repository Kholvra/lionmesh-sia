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
import table from "../../penerimaan/penerimaan.module.css";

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
              className={table.qtyInput}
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
    <Form action={action} className={common.form}>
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
              className={common.textarea}
              id="retur-alasan"
              name="alasan"
              placeholder="Contoh: bahan penyok saat pengiriman"
            />
          </FormField>

          <div className={common.formActions}>
            <SubmitButton
              busy={pending}
              busyLabel="Mengajukan..."
              className={common.primaryButton}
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
