"use client";

import { useActionState, useState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePickerField } from "@/components/ui/datepicker";
import { Select } from "@/components/ui/select/select";
import type { MataUang } from "@/core/master/types";

import { simpanKursAction } from "../actions";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

type KursFormProps = {
  mataUangAktif: readonly MataUang[];
  mataUangTerpilih?: string;
  hariIni: string;
};

export function KursForm({ hariIni, mataUangAktif, mataUangTerpilih }: KursFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanKursAction,
    INITIAL_MASTER_ACTION_STATE,
  );
  // The picker only reports on "Terapkan", so the form owns the submitted date.
  const [tanggal, setTanggal] = useState(hariIni);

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
          {/* Remount on navigation: defaultSelectedKey alone is ignored by an existing select. */}
          <Select
            key={mataUangTerpilih ?? ""}
            defaultSelectedKey={mataUangTerpilih || null}
            items={mataUangAktif.map((item) => ({
              id: item.id,
              label: `${item.kode} — ${item.nama}`,
            }))}
            placeholder="Pilih mata uang"
          >
            {(item) => <Select.Item {...item} />}
          </Select>
        </FormField>

        <FormField
          error={fieldErrors.tanggal}
          label="Tanggal kurs"
          name="tanggal"
          required
        >
          <DatePickerField
            name="tanggal"
            onChange={(value) => setTanggal(value ?? "")}
            required
            value={tanggal || null}
          />
        </FormField>

        <FormField
          error={fieldErrors.nilai}
          helpText="Dalam IDR; transaksi tetap IDR."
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
