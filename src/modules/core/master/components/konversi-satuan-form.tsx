"use client";

import { useActionState } from "react";

import { FormField, Input } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import type { Satuan } from "@/core/master/types";

import { simpanKonversiSatuanAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";
import styles from "../master.module.css";

type KonversiSatuanFormProps = {
  satuanAktif: readonly Satuan[];
};

export function KonversiSatuanForm({ satuanAktif }: KonversiSatuanFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanKonversiSatuanAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className={styles.form} noValidate>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] items-end gap-[var(--space-4)]">
        <FormField
          error={fieldErrors.satuan_dari}
          label="Dari satuan"
          name="satuan_dari"
          required
        >
          <Select name="satuan_dari">
            <option value="">Pilih satuan</option>
            {satuanAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          error={fieldErrors.satuan_ke}
          label="Ke satuan"
          name="satuan_ke"
          required
        >
          <Select name="satuan_ke">
            <option value="">Pilih satuan</option>
            {satuanAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          error={fieldErrors.faktor}
          helpText="1 kode pertama = faktor kode kedua."
          label="Faktor"
          name="faktor"
          required
        >
          <Input
            autoComplete="off"
            inputMode="decimal"
            name="faktor"
            placeholder="Contoh: 12"
          />
        </FormField>
      </div>

      <div className={styles.formActions}>
        <SubmitButton busy={pending} busyLabel="Menyimpan..." size="lg">
          Tambah konversi
        </SubmitButton>
      </div>
    </form>
  );
}
