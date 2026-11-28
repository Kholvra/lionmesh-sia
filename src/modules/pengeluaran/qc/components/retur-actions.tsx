"use client";

import { useActionState } from "react";

import {
  ActionStateNotice,
  Form,
  FormField,
  SubmitButton,
} from "@/components/ui";
import {
  batalkanReturAction,
  putuskanReturAction,
} from "../actions";
import { INITIAL_QC_ACTION_STATE } from "../form-state";

type Props = {
  dokumenId: string;
  versi: number;
  status: string;
  bisaPutuskan: boolean;
  bisaBatal: boolean;
};

export function ReturActions({
  bisaBatal,
  bisaPutuskan,
  dokumenId,
  status,
  versi,
}: Props) {
  if (!bisaPutuskan && !bisaBatal) return null;

  return (
    <div>
      {bisaPutuskan && status === "DIAJUKAN" ? (
        <div className="flex flex-wrap gap-[var(--space-3)] mt-[var(--space-4)]">
          <KeputusanForm dokumenId={dokumenId} setuju versi={versi} />
          <KeputusanForm dokumenId={dokumenId} setuju={false} versi={versi} />
        </div>
      ) : null}

      {bisaBatal && status === "DIAJUKAN" ? (
        <BatalForm dokumenId={dokumenId} versi={versi} />
      ) : null}
    </div>
  );
}

function KeputusanForm({
  dokumenId,
  setuju,
  versi,
}: {
  dokumenId: string;
  setuju: boolean;
  versi: number;
}) {
  const [state, action, pending] = useActionState(
    putuskanReturAction,
    INITIAL_QC_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)] mt-[var(--space-3)]">
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <input name="setuju" type="hidden" value={setuju ? "true" : "false"} />
      {setuju ? null : (
        <FormField
          id="retur-alasan-tolak"
          label="Alasan penolakan"
          name="alasan"
          required
        >
          <textarea
            className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
            id="retur-alasan-tolak"
            name="alasan"
            placeholder="Contoh: qty gagal tidak sesuai berita acara"
            required
          />
        </FormField>
      )}
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
      <SubmitButton
        busy={pending}
        busyLabel="Memproses..."
        size="lg"
        variant={setuju ? "primary" : "danger"}
      >
        {setuju ? "Setujui retur" : "Tolak retur"}
      </SubmitButton>
    </Form>
  );
}

function BatalForm({ dokumenId, versi }: { dokumenId: string; versi: number }) {
  const [state, action, pending] = useActionState(
    batalkanReturAction,
    INITIAL_QC_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)] mt-[var(--space-3)]">
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <FormField
        id="retur-alasan-batal"
        label="Alasan pembatalan retur"
        name="alasan"
        required
      >
        <textarea
          className="w-full min-h-[calc(var(--control-height)*2)] p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-input)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] resize-y focus-visible:border-[var(--border-focus)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)]"
          id="retur-alasan-batal"
          name="alasan"
          placeholder="Contoh: salah pilih baris penerimaan"
          required
        />
      </FormField>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
      <SubmitButton
        busy={pending}
        busyLabel="Membatalkan..."
        size="lg"
        variant="danger"
      >
        Batalkan retur
      </SubmitButton>
    </Form>
  );
}
