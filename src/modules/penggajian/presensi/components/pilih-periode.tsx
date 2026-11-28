import type { PeriodeGaji } from "@/modules/penggajian/periode/types";
import { labelStatusPeriode } from "@/modules/penggajian/periode/rules";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { ui } from "@/modules/penggajian/ui/kelas";

/** Plain GET form so the chosen period lives in the URL and survives reloads. */
export function PilihPeriode({ action, dipilih, periode }: { action: string; dipilih: string; periode: readonly PeriodeGaji[] }) {
  return (
    <form action={action} className={ui.toolbar} method="get">
      <label className={ui.toolbarField}>
        Periode penggajian
        <Select defaultValue={dipilih} name="periode">
          {periode.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nama} · {labelStatusPeriode(p.status)}
            </option>
          ))}
        </Select>
      </label>
      <SubmitButton>Tampilkan</SubmitButton>
    </form>
  );
}
