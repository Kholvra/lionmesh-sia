"use client";

import { useActionState } from "react";

import {
  ActionStateNotice,
  Form,
  FormField,
  Input,
  SubmitButton,
} from "@/components/ui";
import { catatLokasiAction } from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";
import table from "../../penerimaan/penerimaan.module.css";

type Props = {
  penerimaanItemId: string;
  label: string;
  qtyGagal: string;
  lokasi: string | null;
};

export function LokasiForm({ label, lokasi, penerimaanItemId, qtyGagal }: Props) {
  const [state, action, pending] = useActionState(
    catatLokasiAction,
    INITIAL_QC_ACTION_STATE,
  );

  return (
    <Form action={action} className={table.inlineForm}>
      <input name="penerimaan_item_id" type="hidden" value={penerimaanItemId} />
      <span className={common.panelMeta}>
        {label} · gagal {qtyGagal}
      </span>
      <FormField
        label={`Lokasi pemisahan ${label}`}
        name="lokasi"
        required
      >
        <Input defaultValue={lokasi ?? ""} placeholder="Karantina" required />
      </FormField>
      <SubmitButton
        busy={pending}
        busyLabel="..."
        className={common.secondaryButton}
        size="sm"
      >
        Simpan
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
