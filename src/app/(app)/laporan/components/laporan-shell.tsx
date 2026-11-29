import type { ReactNode } from "react";

import type { Profile } from "@/lib/auth/types";
import { cariLaporan, type LaporanSlug } from "../daftar-laporan";
import styles from "../laporan.module.css";

const PAGE_CLASS = "mx-auto w-full max-w-[var(--layout-content-max)]";
const HEADER_CLASS = "mb-[var(--space-6)] flex items-start justify-between gap-[var(--space-6)]";
const TITLE_CLASS = "m-0 text-[length:var(--font-size-title)] font-bold leading-[var(--line-height-title)] text-[color:var(--text-primary)]";
const DESCRIPTION_CLASS = "mt-[var(--space-2)] max-w-[var(--dialog-form-width)] text-[color:var(--text-secondary)]";
const ACTOR_CLASS = "mt-[var(--space-2)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]";

interface LaporanShellProps {
  slug: LaporanSlug;
  profil: Profile;
  children: ReactNode;
}

export function LaporanShell({ slug, profil, children }: LaporanShellProps) {
  const aktif = cariLaporan(slug);

  return (
    <section aria-labelledby="laporan-title" className={`${styles.page} ${PAGE_CLASS}`}>
      <header className={HEADER_CLASS}>
        <div>
          <h1 className={TITLE_CLASS} id="laporan-title">
            {aktif.judul}
          </h1>
          <p className={DESCRIPTION_CLASS}>{aktif.deskripsi}</p>
          <p className={ACTOR_CLASS}>
            Aktor: {profil.peran ?? "—"} · Sumber angka: jurnal yang sudah
            diposting
          </p>
        </div>
      </header>

      {children}
    </section>
  );
}

