"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { Input } from "@/components/ui-adopt/input";
import { DatePickerField } from "@/components/ui-adopt/datepicker";
import { NativeSelect } from "@/components/ui-adopt/select/select-native";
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
          <NativeSelect key={mataUangTerpilih ?? ""} defaultValue={mataUangTerpilih ?? ""} name="mata_uang">
            <option value="">Pilih mata uang</option>
            {mataUangAktif.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} — {item.nama}
              </option>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          error={fieldErrors.tanggal}
          label="Tanggal kurs"
          name="tanggal"
          required
        >
          <DatePickerField name="tanggal" />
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
        <Button busy={pending} size="lg" type="submit">
          Tambah kurs
        </Button>
      </div>
    </form>
  );
}
