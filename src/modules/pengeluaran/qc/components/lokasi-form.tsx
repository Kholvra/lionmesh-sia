"use client";

import { useActionState } from "react";

import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormField } from "@/components/ui";
import { catatLokasiAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import { common } from "@/modules/pengeluaran/ui/kelas";

type Props = {
  penerimaanItemId: string;
  label: string;
  qtyGagal: string;
  satuan: string;
  lokasi: string | null;
};

export function LokasiForm({ label, lokasi, penerimaanItemId, qtyGagal, satuan }: Props) {
  const [state, action, pending] = useActionState(
    catatLokasiAction,
    INITIAL_QC_ACTION_STATE,
  );

  return (
    <Form action={action} className="flex flex-wrap items-center gap-[var(--space-2)]">
      <input name="penerimaan_item_id" type="hidden" value={penerimaanItemId} />
      <span className={common.panelMeta}>
        {label} · gagal {qtyGagal} {satuan}
      </span>
      <FormField
        label={`Lokasi pemisahan ${label}`}
        name="lokasi"
        required
      >
        <Input defaultValue={lokasi ?? ""} placeholder="Karantina" required />
      </FormField>
      <Button busy={pending} size="sm" type="submit" variant="outline">
        Simpan
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}
