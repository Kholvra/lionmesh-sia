"use client";

import { Fragment, useActionState, useMemo, useState } from "react";

import {
  ActionStateNotice,
  DataTable,
  Form,
  FormField,
  Input,
  Notice,
  SubmitButton,
  useTableState,
  type DataTableColumn,
} from "@/components/ui";
import { formatRupiah } from "@/lib/format/money";
import { rupiahKeCents } from "@/modules/pengeluaran/pemasok/format";
import { terbitkanPoAction } from "../actions";
import { hitungTotalPo } from "../baris";
import { INITIAL_PO_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";
import styles from "../purchase-order.module.css";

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

  const columns = useMemo<DataTableColumn<BarisForm>[]>(
    () => [
      { id: "barang", header: "Barang", sortValue: (row) => row.label, render: (row) => row.label },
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
          <Input defaultValue={tanggal} id="po-tanggal" name="tanggal" type="date" />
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

      <DataTable
        caption="Qty boleh disesuaikan; harga satuan mengikuti harga pembanding"
        columns={columns}
        emptyMessage="Tidak ada harga pembanding lengkap untuk pemasok ini."
        onPageChange={table.onPageChange}
        onSortChange={table.onSortChange}
        page={table.page}
        rowKey={(row) => row.itemId}
        rows={table.visibleRows}
        sort={table.sort}
        totalItems={table.totalItems}
        variant="compact"
      />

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
        <SubmitButton
          busy={pending}
          busyLabel="Menerbitkan..."
          disabled={kosong || ppnPersen === null}
          size="lg"
        >
          Terbitkan PO
        </SubmitButton>
      </div>
    </Form>
  );
}
