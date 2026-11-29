import Link from "next/link";
import { forbidden } from "next/navigation";

import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { DAFTAR_LAPORAN, RUTE } from "./daftar-laporan";
import styles from "./laporan.module.css";

const PAGE_CLASS = "mx-auto w-full max-w-[var(--layout-content-max)]";
const HEADER_CLASS = "mb-[var(--space-6)] flex items-start justify-between gap-[var(--space-6)]";
const TITLE_CLASS = "m-0 text-[length:var(--font-size-title)] font-bold leading-[var(--line-height-title)] text-[color:var(--text-primary)]";
const DESCRIPTION_CLASS = "mt-[var(--space-2)] max-w-[var(--dialog-form-width)] text-[color:var(--text-secondary)]";
const ACTOR_CLASS = "mt-[var(--space-2)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]";
const CARDS_CLASS = "mb-[var(--space-5)] grid grid-cols-2 gap-[var(--space-4)]";
const CARD_CLASS = "flex min-h-[var(--report-card-min-height)] flex-col gap-[var(--space-2)] rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-5)] text-inherit no-underline shadow-[var(--shadow-sm)] transition-[border-color] duration-[var(--motion-fast)] ease-out hover:border-[color:var(--brand-500)]";
const CARD_TITLE_CLASS = "m-0 text-[length:var(--font-size-section)] font-semibold leading-[var(--line-height-section)] text-[color:var(--text-primary)]";
const CARD_TEXT_CLASS = "m-0 text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]";
const NOTE_CLASS = "mt-[var(--space-2)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] text-[color:var(--text-muted)]";

export const instant = false;

export default async function LaporanIndexPage() {
  const { profile } = await requireSesi();

  if (!cekIzin(profile.peran, "lihat_laporan_keuangan")) {
    forbidden();
  }

  return (
    <section aria-labelledby="laporan-title" className={`${styles.page} ${PAGE_CLASS}`}>
      <header className={HEADER_CLASS}>
        <div>
          <h1 className={TITLE_CLASS} id="laporan-title">
            Laporan keuangan
          </h1>
          <p className={DESCRIPTION_CLASS}>
            Tujuh laporan yang dibaca dari jurnal yang sudah diposting. Setiap
            angka dapat ditelusuri ke baris jurnal sumbernya.
          </p>
          <p className={ACTOR_CLASS}>
            Aktor: {profile.peran ?? "—"} · Satu laporan dibuka untuk satu bulan
            kalender
          </p>
        </div>
      </header>

      <div className={`${styles.cards} ${CARDS_CLASS}`}>
        {DAFTAR_LAPORAN.map((laporan) => (
          <Link
            className={CARD_CLASS}
            href={RUTE.laporan[laporan.slug]}
            key={laporan.slug}
          >
            <h2 className={CARD_TITLE_CLASS}>{laporan.judul}</h2>
            <p className={CARD_TEXT_CLASS}>{laporan.deskripsi}</p>
          </Link>
        ))}
      </div>

      <p className={NOTE_CLASS}>
        Pilih laporan, lalu pilih satu bulan kalender pada filter periode.
        Membuka laporan tidak mengubah jurnal, saldo, atau status periode.
      </p>
    </section>
  );
}
