"use client";

import { useActionState, useMemo, Fragment } from "react";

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
import { catatPenerimaanAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";
import styles from "../penerimaan.module.css";

type Baris = {
  poItemId: string;
  produkId: string;
  label: string;
  qtyPo: string;
  sisa: string;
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

  const columns = useMemo<DataTableColumn<Baris>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.label, render: (row) => row.label },
      { id: "qtyPo", header: "Qty PO", align: "right", sortValue: (row) => Number(row.qtyPo), render: (row) => row.qtyPo },
      { id: "sisa", header: "Sisa", align: "right", sortValue: (row) => Number(row.sisa), render: (row) => row.sisa },
      {
        id: "qty",
        header: "Qty diterima",
        align: "right",
        render: (row) => (
          <>
            <input name="po_item_id" type="hidden" value={row.poItemId} />
            <Input
              aria-label={`Qty diterima ${row.label}`}
              className={styles.qtyInput}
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
  const table = useTableState(baris);
  const tersembunyi = baris.filter(
    (item) => !table.visibleRows.some((row) => row.poItemId === item.poItemId),
  );

  return (
    <Form action={action} className={common.form}>
      <input name="po_id" type="hidden" value={poId} />
      <input name="versi_po" type="hidden" value={versiPo} />

      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />

      <div className={common.formGrid}>
        <FormField id="terima-tanggal" label="Tanggal penerimaan" name="tanggal" required>
          <Input defaultValue={tanggal} id="terima-tanggal" name="tanggal" type="date" />
        </FormField>

        <FormField id="terima-jenis" label="Jenis penerimaan" name="jenis" required>
          <select className={styles.select} defaultValue="PENUH" id="terima-jenis" name="jenis">
            <option value="PENUH">Penuh</option>
            <option value="SEBAGIAN">Sebagian</option>
          </select>
        </FormField>

        {satuGudang ? (
          <div className={styles.fieldFull}>
            <input name="gudang_id" type="hidden" value={satuGudang.id} />
            <p className={common.panelMeta}>Gudang tujuan: {satuGudang.nama}</p>
          </div>
        ) : (
          <FormField id="terima-gudang" label="Gudang tujuan" name="gudang_id" required>
            <select className={styles.select} id="terima-gudang" name="gudang_id">
              <option value="">Pilih gudang</option>
              {gudang.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama}
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>

      <p className={common.panelMeta}>
        PO {poNomor} · qty awal mengikuti sisa PO. Penerimaan penuh dengan qty lebih
        kecil dicatat sebagai selisih.
      </p>

      <DataTable
        caption="Qty diterima per baris PO"
        columns={columns}
        emptyMessage="PO ini belum memuat barang."
        onPageChange={table.onPageChange}
        onSortChange={table.onSortChange}
        page={table.page}
        rowKey={(row) => row.poItemId}
        rows={table.visibleRows}
        sort={table.sort}
        totalItems={table.totalItems}
        variant="compact"
      />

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
        <SubmitButton
          busy={pending}
          busyLabel="Menyimpan..."
          className={common.primaryButton}
          size="lg"
        >
          Catat penerimaan
        </SubmitButton>
      </div>
    </Form>
  );
}
