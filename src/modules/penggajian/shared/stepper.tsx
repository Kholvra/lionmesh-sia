import type { StatusPeriode } from "@/modules/penggajian/periode/types";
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

// The whole payroll cycle, one step per role hand-off. One Supervisor decision
// moves the period from Rekap to Tervalidasi (D-79), so validation is one step.
export const ALUR_PENGGAJIAN: readonly LangkahAlur[] = [
  { label: "Rekap", peran: "HR" },
  { label: "Validasi", peran: "Supervisor Lapangan" },
  { label: "Draft payroll", peran: "HR" },
  { label: "Periksa", peran: "Accounting" },
  { label: "Setujui", peran: "Direksi" },
  { label: "Bayar", peran: "Finance" },
];

// Index of the step waiting on someone; Revisi goes back to HR's recalculation,
// and a paid or posted period has every step done.
const LANGKAH_STATUS: Record<StatusPeriode, number> = {
  TERBUKA: 0,
  REKAP: 1,
  TERVALIDASI: 2,
  REVISI: 2,
  DRAFT_TERHITUNG: 3,
  DIPERIKSA: 4,
  DISETUJUI: 5,
  GAGAL_TRANSFER: 5,
  DIBAYAR: ALUR_PENGGAJIAN.length,
  DIPOSTING: ALUR_PENGGAJIAN.length,
};

export function langkahPenggajian(status: StatusPeriode): number {
  return LANGKAH_STATUS[status];
}
