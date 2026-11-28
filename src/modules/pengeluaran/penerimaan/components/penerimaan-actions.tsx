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
        <textarea
          className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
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
        size="lg"
        variant="danger"
      >
        Batalkan penerimaan
      </SubmitButton>
    </Form>
  );
}
