"use client";

import { useActionState } from "react";

import { ActionStateNotice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import type { AksiState } from "@/modules/penggajian/karyawan/actions";
import { ui } from "@/modules/penggajian/ui/kelas";

type AbsenTombolProps = {
  aksi: () => Promise<AksiState>;
  label: string;
};

export function AbsenTombol({ aksi, label }: AbsenTombolProps) {
  const [state, dispatch, pending] = useActionState(aksi, null);
  return (
    <form action={dispatch} className={ui.stack}>
      <ActionStateNotice judulGagal="" state={state && !state.ok ? state : null} />
      <div>
        <Button busy={pending} type="submit">{label}</Button>
      </div>
    </form>
  );
}
