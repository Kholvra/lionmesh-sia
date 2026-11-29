import Link from "next/link";
import type { ReactNode } from "react";

import { common } from "@/modules/pengeluaran/ui/kelas";

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";
const KOLOM =
  "px-[var(--space-3)] py-[var(--space-2)] text-left text-[length:var(--font-size-body-sm)]";
const LABEL =
  "m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)]";
const INPUT =
  "h-[var(--control-height)] px-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-strong)] rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[color:var(--text-primary)]";
const TOMBOL =
  "inline-flex items-center justify-center h-[var(--control-height)] px-[var(--space-4)] rounded-[var(--radius-md)] bg-[var(--brand-700)] text-[color:var(--text-on-brand)] font-semibold";

export const KELAS = {
  panel: PANEL,
  kolom: KOLOM,
  numerik: "text-right tabular-nums",
  label: LABEL,
  input: INPUT,
  tombol: TOMBOL,
  formulir: "flex flex-wrap items-end gap-[var(--space-4)]",
  medan: "flex flex-col gap-[var(--space-1)]",
  tabel: "w-full border-collapse text-[color:var(--text-primary)]",
  peringatan: common.messageError,
  kosong: common.emptyState,
} as const;

export function LaporanShell({
  breadcrumb,
  judul,
  deskripsi,
  children,
}: {
  breadcrumb: string;
  judul: string;
  deskripsi: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={judul}
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>{breadcrumb}</p>
          <h1 className={common.title}>{judul}</h1>
          <p className={common.description}>{deskripsi}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

export function AksesDitolak() {
  return (
    <LaporanShell
      breadcrumb="Siklus Pengeluaran / Laporan"
      judul="Akses Ditolak"
      deskripsi="Laporan ini hanya dapat dibuka oleh peran yang berwenang."
    >
      <p className={KELAS.peringatan} role="alert">
        Peran Anda tidak berwenang melihat laporan ini.
      </p>
    </LaporanShell>
  );
}

export function PesanError({ pesan }: { pesan: string }) {
  return (
    <p className={KELAS.peringatan} role="alert">
      {pesan}
    </p>
  );
}

export function TidakAdaData() {
  return <p className={KELAS.kosong}>Tidak ada data pada filter ini.</p>;
}

export function TautanDokumen({
  href,
  children,
}: {
  href: string | null;
  children: ReactNode;
}) {
  if (!href) return <>{children}</>;
  return (
    <Link
      className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
      href={href}
    >
      {children}
    </Link>
  );
}
