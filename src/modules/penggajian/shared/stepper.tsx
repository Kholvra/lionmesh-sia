import { ui } from "@/modules/penggajian/ui/kelas";

export type LangkahAlur = { label: string; peran: string };
export type StatusLangkah = "selesai" | "aktif" | "berikutnya";

const LABEL_STATUS: Record<StatusLangkah, string> = {
  selesai: "selesai",
  aktif: "sedang berjalan",
  berikutnya: "belum dimulai",
};

/** Process stepper from the prototype: done steps show a check, the active one is filled. */
export function Stepper({ langkah, aktif }: { langkah: readonly LangkahAlur[]; aktif: number }) {
  const status = (i: number): StatusLangkah => (i < aktif ? "selesai" : i === aktif ? "aktif" : "berikutnya");
  return (
    <ol aria-label="Alur proses" className={ui.stepper}>
      {langkah.map((l, i) => {
        const s = status(i);
        return (
          <li
            aria-current={s === "aktif" ? "step" : undefined}
            aria-label={`Langkah ${i + 1}: ${l.label}, ${l.peran} — ${LABEL_STATUS[s]}`}
            className={ui.langkah}
            data-status={s}
            key={l.label}
          >
            <span aria-hidden="true" className={ui.langkahNomor}>{s === "selesai" ? "✓" : i + 1}</span>
            <span className={ui.langkahTeks}>
              <span className={ui.langkahLabel}>{l.label}</span>
              <span className={ui.langkahPeran}>{l.peran}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export const ALUR_REKAP: readonly LangkahAlur[] = [
  { label: "Rekap", peran: "HR" },
  { label: "Validasi Supervisor Lapangan", peran: "Supervisor Lapangan" },
  { label: "Tervalidasi", peran: "Supervisor Lapangan" },
  { label: "Draft payroll", peran: "HR" },
];

/** Terbuka → step 1, Rekap → step 2, Tervalidasi → step 3, payroll stages → step 4. */
export function langkahRekap(status: string): number {
  if (status === "TERBUKA") return 0;
  if (status === "REKAP") return 1;
  if (status === "TERVALIDASI") return 2;
  return 3;
}
