"use client";

import { useActionState, useMemo } from "react";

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
import type { ExceptionPengadaanView } from "@/core/pengadaan";
import { tutupExceptionAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  exception: readonly ExceptionPengadaanView[];
  produkNama: ReadonlyMap<string, string>;
  bisaTutup: boolean;
};

export function ExceptionList({ bisaTutup, exception, produkNama }: Props) {
  const columns = useMemo<DataTableColumn<ExceptionPengadaanView>[]>(() => {
    const kolom: DataTableColumn<ExceptionPengadaanView>[] = [
      { id: "po", header: "PO", sortValue: (row) => row.poNomor ?? row.poId, render: (row) => row.poNomor ?? row.poId },
      {
        id: "barang",
        header: "Barang",
        sortValue: (row) => (row.produkId ? (produkNama.get(row.produkId) ?? row.produkId) : ""),
        render: (row) =>
          row.produkId ? (produkNama.get(row.produkId) ?? row.produkId) : "—",
      },
      {
        id: "tipe",
        header: "Tipe",
        sortValue: (row) => row.tipe,
        render: (row) => (row.tipe === "KELEBIHAN_QTY" ? "Kelebihan" : "Selisih"),
      },
      { id: "qtyPo", header: "Qty PO", align: "right", sortValue: (row) => Number(row.qtyPo), render: (row) => row.qtyPo },
      { id: "qtyDiterima", header: "Qty diterima", align: "right", sortValue: (row) => Number(row.qtyDiterima), render: (row) => row.qtyDiterima },
      { id: "selisih", header: "Selisih", align: "right", sortValue: (row) => Number(row.selisih), render: (row) => row.selisih },
    ];
    if (bisaTutup) {
      kolom.push({
        id: "tutup",
        header: "Tutup",
        render: (row) => <TutupForm exceptionId={row.id} />,
      });
    }
    return kolom;
  }, [bisaTutup, produkNama]);

  const table = useTableState(exception, {
    emptyMessage: "Tidak ada selisih qty yang menunggu keputusan Purchasing.",
  });

  return (
    <DataTable
      caption="Selisih dan kelebihan qty yang menunggu keputusan Purchasing"
      columns={columns}
      emptyMessage={table.emptyMessage}
      onPageChange={table.onPageChange}
      onSortChange={table.onSortChange}
      page={table.page}
      rowKey={(row) => row.id}
      rows={table.visibleRows}
      sort={table.sort}
      totalItems={table.totalItems}
      variant="compact"
    />
  );
}

function TutupForm({ exceptionId }: { exceptionId: string }) {
  const [state, action, pending] = useActionState(
    tutupExceptionAction,
    INITIAL_PENERIMAAN_ACTION_STATE,
  );

  return (
    <Form action={action} className={common.inlineForm}>
      <input name="exception_id" type="hidden" value={exceptionId} />
      <FormField label="Alasan penutupan" name="alasan" required>
        <Input placeholder="Alasan" />
      </FormField>
      <SubmitButton
        busy={pending}
        busyLabel="..."
        className={common.secondaryButton}
        size="sm"
      >
        Tutup
      </SubmitButton>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}
