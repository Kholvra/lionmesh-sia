"use client";

import { useActionState } from "react";

import { FormField, Input } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/action-state-notice";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import type { MataUang } from "@/core/master/types";

import { simpanKursAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

type KursFormProps = {
  mataUangAktif: readonly MataUang[];
  mataUangTerpilih?: string;
};

export function KursForm({ mataUangAktif, mataUangTerpilih }: KursFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanKursAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] items-end gap-[var(--space-4)]">
        <FormField
          error={fieldErrors.mata_uang}
          label="Mata uang"
          name="mata_uang"
          required
        >
          {/* Remount on navigation: defaultValue alone is ignored by an existing select. */}
          <Select key={mataUangTerpilih ?? ""} defaultValue={mataUangTerpilih ?? ""} name="mata_uang">
            <option value="">Pilih mata uang</option>
            {mataUangAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          error={fieldErrors.tanggal}
          label="Tanggal kurs"
          name="tanggal"
          required
        >
          <Input name="tanggal" type="date" />
        </FormField>

        <FormField
          error={fieldErrors.nilai}
          helpText="Dalam IDR; transaksi tetap IDR (D-38)."
          label="Nilai kurs"
          name="nilai"
          required
        >
          <Input
            autoComplete="off"
            inputMode="decimal"
            name="nilai"
            placeholder="Contoh: 16250,75"
          />
        </FormField>
      </div>

      <div className="flex flex-wrap items-center gap-[var(--space-3)] pt-[var(--space-2)]">
        <SubmitButton busy={pending} busyLabel="Menyimpan..." size="lg">
          Tambah kurs
        </SubmitButton>
      </div>
    </form>
  );
}
