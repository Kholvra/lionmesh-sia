"use client";

import { useActionState } from "react";

import {
  ActionStateNotice,
  Form,
  FormField,
  SubmitButton,
} from "@/components/ui";
import { batalkanPenerimaanAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";
import common from "../../permintaan/permintaan.module.css";

type Props = {
  dokumenId: string;
  versi: number;
};

export function PenerimaanActions({ dokumenId, versi }: Props) {
  const [state, action, pending] = useActionState(
    batalkanPenerimaanAction,
    INITIAL_PENERIMAAN_ACTION_STATE,
  );

  return (
    <Form action={action} className={common.actionForm}>
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <FormField
        helpText="Penerimaan tidak bisa diedit. Batalkan lalu catat penerimaan baru."
        id="penerimaan-alasan-batal"
        label="Alasan pembatalan"
        name="alasan"
        required
      >
        <textarea
          className={common.textarea}
          id="penerimaan-alasan-batal"
          name="alasan"
          placeholder="Contoh: salah input qty"
          required
        />
      </FormField>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
      <SubmitButton
        busy={pending}
        busyLabel="Membatalkan..."
        className={common.dangerButton}
        size="lg"
      >
        Batalkan penerimaan
      </SubmitButton>
    </Form>
  );
}
