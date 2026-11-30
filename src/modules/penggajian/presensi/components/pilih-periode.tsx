"use client";

import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { labelStatusPeriode } from "@/modules/penggajian/periode/rules";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select/select";
import { ui } from "@/modules/penggajian/ui/kelas";

/** Plain GET form so the chosen period lives in the URL and survives reloads. */
export function PilihPeriode({ action, dipilih, periode, tab }: { action: string; dipilih: string; periode: readonly PeriodeGaji[]; tab?: string }) {
  return (
    <form action={action} className={ui.toolbar} method="get">
      {tab ? <input name="tab" type="hidden" value={tab} /> : null}
      <label className={ui.toolbarField}>
        Periode penggajian
        <Select
          defaultSelectedKey={dipilih || null}
          items={periode.map((p) => ({
            id: p.id,
            label: `${p.nama} · ${labelStatusPeriode(p.status)}`,
          }))}
          name="periode"
          placeholder="Pilih periode"
        >
          {(item) => <Select.Item {...item} />}
        </Select>
      </label>
      <Button type="submit">Tampilkan</Button>
    </form>
  );
}
