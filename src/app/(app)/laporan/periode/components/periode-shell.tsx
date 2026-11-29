import type { ReactNode } from "react";

import type { Profile } from "@/lib/auth/types";

import laporanStyles from "../../laporan.module.css";

const PAGE_CLASS = "mx-auto w-full max-w-[var(--layout-content-max)]";
const HEADER_CLASS = "mb-[var(--space-6)] flex items-start justify-between gap-[var(--space-6)]";
const TITLE_CLASS = "m-0 text-[length:var(--font-size-title)] font-bold leading-[var(--line-height-title)] text-[color:var(--text-primary)]";
const DESCRIPTION_CLASS = "mt-[var(--space-2)] max-w-[var(--dialog-form-width)] text-[color:var(--text-secondary)]";
const ACTOR_CLASS = "mt-[var(--space-2)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]";

interface PeriodeShellProps {
  judul: string;
  deskripsi: string;
  profil: Profile;
  children: ReactNode;
}

export function PeriodeShell({
  judul,
  deskripsi,
  profil,
  children,
}: PeriodeShellProps) {
  return (
    <section aria-labelledby="periode-title" className={`${laporanStyles.page} ${PAGE_CLASS}`}>
      <header className={HEADER_CLASS}>
        <div>
          <h1 className={TITLE_CLASS} id="periode-title">
            {judul}
          </h1>
          <p className={DESCRIPTION_CLASS}>{deskripsi}</p>
          <p className={ACTOR_CLASS}>
            Aktor: {profil.peran ?? "—"} · Hanya Accounting yang dapat menutup
            periode
          </p>
        </div>
      </header>

      {children}
    </section>
  );
}

