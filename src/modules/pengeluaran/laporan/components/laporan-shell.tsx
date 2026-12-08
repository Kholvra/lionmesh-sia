import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/ui";
import { ErrorToast } from "@/components/ui/error-toast";
import { common } from "@/modules/pengeluaran/ui/kelas";

const PANEL =
  "p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]";
const LABEL =
  "m-0 text-[color:var(--text-primary)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]";

export const KELAS = {
  panel: PANEL,
  label: LABEL,
  formulir: "flex flex-wrap items-end gap-[var(--space-4)]",
  medan: "flex flex-col gap-[var(--space-1)]",
  kosong: common.emptyState,
} as const;

export function LaporanShell({
  breadcrumb,
  judul,
  deskripsi,
  nav,
  children,
}: {
  breadcrumb: string;
  judul: string;
  deskripsi: string;
  nav?: ReactNode;
  children: ReactNode;
}) {
  void breadcrumb;
  return (
    <section
      aria-label={judul}
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader description={deskripsi} title={judul} />
      {nav}
      {children}
    </section>
  );
}

export function PesanError({ pesan }: { pesan: string }) {
  return <ErrorToast message={pesan} title="Laporan tidak dapat dimuat" />;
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
