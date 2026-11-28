"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { Input } from "@/components/ui-adopt/input";

import { simpanKategoriProdukAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

export function KategoriProdukForm() {
  const [state, formAction, pending] = useActionState(
    simpanKategoriProdukAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] items-end gap-[var(--space-4)]">
        <FormField error={fieldErrors.kode} label="Kode kategori" name="kode" required>
          <Input
            autoComplete="off"
            name="kode"
            placeholder="Contoh: KAT-01"
          />
        </FormField>

        <FormField error={fieldErrors.nama} label="Nama kategori" name="nama" required>
          <Input
            autoComplete="off"
            name="nama"
            placeholder="Contoh: Bahan Baku"
          />
        </FormField>

        <Button busy={pending} size="lg" type="submit">Tambah kategori</Button>
      </div>
    </form>
  );
}
