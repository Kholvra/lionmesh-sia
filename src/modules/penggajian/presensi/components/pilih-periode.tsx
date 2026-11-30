"use client";

import { useRouter } from "next/navigation";

import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { labelStatusPeriode } from "@/modules/penggajian/periode/rules";
import { Select } from "@/components/ui/select/select";
import { ui } from "@/modules/penggajian/ui/kelas";

/** Keep the chosen period in the URL so it survives reloads and navigation. */
export function PilihPeriode({ action, dipilih, periode, tab }: { action: string; dipilih: string; periode: readonly PeriodeGaji[]; tab?: string }) {
  const router = useRouter();

  return (
    <div className={ui.toolbar}>
      <label className={ui.toolbarField}>
        Periode penggajian
        <Select
          selectedKey={dipilih || null}
          onSelectionChange={(key) => {
            if (key == null) return;
            const params = new URLSearchParams({ periode: String(key) });
            if (tab) params.set("tab", tab);
            router.push(`${action}?${params.toString()}`);
          }}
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
    </div>
  );
}
