"use client";

import { useActionState } from "react";

import { Form, FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { TextArea } from "@/components/ui-adopt/input";
import { batalkanPenerimaanAction } from "../actions";
import { INITIAL_PENERIMAAN_ACTION_STATE } from "../form-state";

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
    <Form action={action} className="grid gap-[var(--space-2)] mt-[var(--space-3)]">
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <FormField
        helpText="Penerimaan tidak bisa diedit. Batalkan lalu catat penerimaan baru."
        id="penerimaan-alasan-batal"
        label="Alasan pembatalan"
        name="alasan"
        required
      >
        <TextArea
          className="min-h-[calc(var(--control-height)*2)]"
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
      <Button busy={pending} size="lg" type="submit" variant="destructive-outline">
        Batalkan penerimaan
      </Button>
    </Form>
  );
}
