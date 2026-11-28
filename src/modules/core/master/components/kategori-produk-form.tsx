"use client";

import { useActionState } from "react";

import { FormField, Input } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { SubmitButton } from "@/components/ui/submit-button";

import { simpanKategoriProdukAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";
import styles from "../master.module.css";

export function KategoriProdukForm() {
  const [state, formAction, pending] = useActionState(
    simpanKategoriProdukAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className={styles.form} noValidate>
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

        <SubmitButton busy={pending} busyLabel="Menyimpan..." size="lg">Tambah kategori</SubmitButton>
      </div>
    </form>
  );
}
