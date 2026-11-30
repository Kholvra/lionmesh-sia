"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { ActionStateNotice, FormField, FormFooter } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateBatasKreditAction } from "../actions";
import { INITIAL_FORM_STATE } from "../form-state";

type BatasKreditFormProps = {
  id: string;
  nama: string;
  batasKreditSaatIni: string;
};

export function BatasKreditForm({
  id,
  nama,
  batasKreditSaatIni,
}: BatasKreditFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updateBatasKreditAction,
    INITIAL_FORM_STATE
  );

  if (state.ok && state.message) {
    return (
      <div className="mt-[var(--space-4)] grid justify-items-start gap-[var(--space-3)]">
        <ActionStateNotice state={state} judulSukses="" />
        <Button
          onClick={() => {
            setOpen(false);
            router.refresh();
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          Selesai
        </Button>
      </div>
    );
  }

  if (!open) {
    return (
      <Button
        className="mt-[var(--space-2)]"
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        Ubah Batas Kredit
      </Button>
    );
  }

  return (
    <div className="mt-[var(--space-4)] grid gap-[var(--space-3)] p-[var(--space-4)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--bg-subtle)]">
      <div className="grid gap-[var(--space-1)]">
        <h3 className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)]">
          Ubah batas kredit — {nama}
        </h3>
        <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)]">
          Batas kredit menentukan pagu piutang maksimal sebelum pesanan ditahan
          untuk approval. Isi 0 untuk transaksi tunai.
        </p>
      </div>

      <ActionStateNotice state={state.message && !state.ok ? state : null} />

      <form action={formAction} className="grid gap-[var(--space-4)]">
        <input name="id" type="hidden" value={id} />

        <FormField
          error={state.fieldErrors?.batasKredit?.[0]}
          label="Batas kredit baru (Rp)"
          name="batasKredit"
          required
        >
          <Input
            defaultValue={batasKreditSaatIni}
            inputMode="decimal"
            name="batasKredit"
            placeholder="0"
          />
        </FormField>

        <FormFooter
          busy={isPending}
          busyLabel="Menyimpan..."
          onCancel={() => setOpen(false)}
          submitLabel={isPending ? "Menyimpan..." : "Simpan batas kredit"}
        />
      </form>
    </div>
  );
}
