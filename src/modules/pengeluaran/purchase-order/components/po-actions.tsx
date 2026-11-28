"use client";

import { useActionState } from "react";

import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { Input } from "@/components/ui-adopt/input";
import { Form, FormField } from "@/components/ui";
import { batalkanPoAction, catatKonfirmasiAction } from "../actions";
import { INITIAL_PO_ACTION_STATE } from "../form-state";

type Props = {
  dokumenId: string;
  versi: number;
  catatanKonfirmasi: string | null;
  bisaBatalkan: boolean;
};

export function PoActions({
  bisaBatalkan,
  catatanKonfirmasi,
  dokumenId,
  versi,
}: Props) {
  return (
    <div>
      <KonfirmasiForm
        catatanKonfirmasi={catatanKonfirmasi}
        dokumenId={dokumenId}
      />
      {bisaBatalkan ? <BatalkanForm dokumenId={dokumenId} versi={versi} /> : null}
    </div>
  );
}

function KonfirmasiForm({
  catatanKonfirmasi,
  dokumenId,
}: {
  catatanKonfirmasi: string | null;
  dokumenId: string;
}) {
  const [state, action, pending] = useActionState(
    catatKonfirmasiAction,
    INITIAL_PO_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)] mt-[var(--space-3)]">
      <input name="id" type="hidden" value={dokumenId} />
      <FormField
        helpText="Catatan konfirmasi pemasok, bukan status dokumen."
        id="po-konfirmasi"
        label="Konfirmasi pemasok"
        name="catatan"
        required
      >
        <Input
          defaultValue={catatanKonfirmasi ?? ""}
          id="po-konfirmasi"
          name="catatan"
          placeholder="Contoh: dikonfirmasi via telepon 27/11"
          required
        />
      </FormField>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
      <Button
        busy={pending}
        size="lg"
        type="submit"
        variant="outline"
      >
        Simpan konfirmasi
      </Button>
    </Form>
  );
}

function BatalkanForm({ dokumenId, versi }: { dokumenId: string; versi: number }) {
  const [state, action, pending] = useActionState(
    batalkanPoAction,
    INITIAL_PO_ACTION_STATE,
  );

  return (
    <Form action={action} className="grid gap-[var(--space-2)] mt-[var(--space-3)]">
      <input name="id" type="hidden" value={dokumenId} />
      <input name="versi" type="hidden" value={versi} />
      <FormField
        helpText="PO dan permintaannya dibatalkan. Pemesanan ulang lewat permintaan baru."
        id="po-alasan-batal"
        label="Alasan pembatalan"
        name="alasan"
        required
      >
        <Input
          id="po-alasan-batal"
          name="alasan"
          placeholder="Contoh: pemasok membatalkan harga"
          required
        />
      </FormField>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />
      <Button
        busy={pending}
        size="lg"
        type="submit"
        variant="destructive-outline"
      >
        Batalkan PO
      </Button>
    </Form>
  );
}
