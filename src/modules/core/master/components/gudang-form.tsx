"use client";

import { useActionState } from "react";

import { FormField } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Input } from "@/components/ui-adopt/input";
import { FormFooter } from "@/components/ui/form-footer";
import type { Gudang } from "@/core/master/types";

import { simpanGudangAction } from "../actions";
import { PATH_MASTER_GUDANG } from "../constants";
import { INITIAL_MASTER_ACTION_STATE } from "../form-state";

type GudangFormProps = {
  gudang?: Gudang;
};

export function GudangForm({ gudang }: GudangFormProps) {
  const [state, formAction, pending] = useActionState(
    simpanGudangAction,
    INITIAL_MASTER_ACTION_STATE,
  );

  const fieldErrors = state.fieldErrors ?? {};
  const cancelHref = gudang
    ? `${PATH_MASTER_GUDANG}?id=${gudang.id}`
    : PATH_MASTER_GUDANG;

  return (
    <form action={formAction} className="grid gap-[var(--space-4)]" noValidate>
      {gudang ? <input name="id" type="hidden" value={gudang.id} /> : null}

      <ActionStateNotice judulGagal="" judulSukses="" state={state} variant="inline" />

      <div className="grid grid-cols-2 gap-[var(--space-4)]">
        <FormField error={fieldErrors.kode} label="Kode gudang" name="kode" required>
          <Input
            autoComplete="off"
            defaultValue={gudang?.kode ?? ""}
            name="kode"
            placeholder="Contoh: GUDANG-02"
          />
        </FormField>

        <FormField error={fieldErrors.nama} label="Nama gudang" name="nama" required>
          <Input
            autoComplete="off"
            defaultValue={gudang?.nama ?? ""}
            name="nama"
            placeholder="Contoh: Gudang Bahan"
          />
        </FormField>
      </div>

      <FormFooter
        busy={pending}
        busyLabel="Menyimpan..."
        cancelHref={cancelHref}
        submitLabel={gudang ? "Simpan perubahan" : "Simpan gudang"}
      />
    </form>
  );
}
