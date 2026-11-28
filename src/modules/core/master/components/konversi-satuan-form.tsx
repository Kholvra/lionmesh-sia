"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { Input } from "@/components/ui-adopt/input";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
import type { Satuan } from "@/core/master/types";

import { simpanKonversiSatuanAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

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
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] items-end gap-[var(--space-4)]">
        <FormField
          error={fieldErrors.satuan_dari}
          label="Dari satuan"
          name="satuan_dari"
          required
        >
          <NativeSelect name="satuan_dari">
            <option value="">Pilih satuan</option>
            {satuanAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          error={fieldErrors.satuan_ke}
          label="Ke satuan"
          name="satuan_ke"
          required
        >
          <NativeSelect name="satuan_ke">
            <option value="">Pilih satuan</option>
            {satuanAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </NativeSelect>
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

      <div className="flex flex-wrap items-center gap-[var(--space-3)] pt-[var(--space-2)]">
        <Button busy={pending} size="lg" type="submit">
          Tambah konversi
        </Button>
      </div>
    </form>
  );
}
