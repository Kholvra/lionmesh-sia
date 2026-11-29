"use client";

import { useActionState } from "react";

import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { FormFooter } from "@/components/ui/form-footer";

import { RUTE } from "../../daftar-laporan";
import { tutupPeriodeAction } from "../actions";

interface FormTutupPeriodeProps {
  periode: string;
  bisaDitutup: boolean;
}

export function FormTutupPeriode({
  periode,
  bisaDitutup,
}: FormTutupPeriodeProps) {
  const [state, formAction, pending] = useActionState(tutupPeriodeAction, null);

  return (
    <form action={formAction}>
      <input name="periode" type="hidden" value={periode} />
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state?.ok === false ? state : null}
        variant="inline"
      />
      <FormFooter
        busyLabel="Menutup…"
        cancelHref={RUTE.periode}
        pending={pending}
        submitDisabled={!bisaDitutup}
        submitLabel="Tutup periode"
      />
    </form>
  );
}
