"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Input } from "@/components/ui-adopt/input";
import { FormFooter } from "@/components/ui/form-footer";
import type { Satuan } from "@/core/master/types";

import { simpanSatuanAction } from "../actions";
import { PATH_MASTER_SATUAN } from "../constants";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

type SatuanFormProps = {
  satuan?: Satuan;
};

export function SatuanForm({ satuan }: SatuanFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanSatuanAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};
  const cancelHref = satuan
    ? `${PATH_MASTER_SATUAN}?id=${satuan.id}`
    : PATH_MASTER_SATUAN;

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      {satuan ? <input name="id" type="hidden" value={satuan.id} /> : null}

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField error={fieldErrors.kode} label="Kode satuan" name="kode" required>
          <Input
            autoComplete="off"
            defaultValue={satuan?.kode ?? ""}
            name="kode"
            placeholder="Contoh: KG"
          />
        </FormField>

        <FormField error={fieldErrors.nama} label="Nama satuan" name="nama" required>
          <Input
            autoComplete="off"
            defaultValue={satuan?.nama ?? ""}
            name="nama"
            placeholder="Contoh: Kilogram"
          />
        </FormField>
      </div>

      <FormFooter
        busy={pending}
        busyLabel="Menyimpan..."
        cancelHref={cancelHref}
        submitLabel={satuan ? "Simpan perubahan" : "Simpan satuan"}
      />
    </form>
  );
}
