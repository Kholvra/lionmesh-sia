import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cekIzin } from "@/lib/auth/permissions";
import type { Peran } from "@/lib/auth/types";

export type LaporanTab = "pembelian" | "pembayaran" | "sisa-utang";

const TABS: readonly {
  key: LaporanTab;
  label: string;
  href: string;
  aksi: "lihat_laporan_pembelian" | "lihat_laporan_kas" | "lihat_invoice_pemasok";
}[] = [
  {
    key: "pembelian",
    label: "Daftar Pembelian",
    href: "/pengeluaran/laporan/pembelian",
    aksi: "lihat_laporan_pembelian",
  },
  {
    key: "pembayaran",
    label: "Pembayaran Pemasok",
    href: "/pengeluaran/laporan/pembayaran",
    aksi: "lihat_laporan_kas",
  },
  {
    key: "sisa-utang",
    label: "Sisa Utang per Invoice",
    href: "/pengeluaran/laporan/sisa-utang",
    aksi: "lihat_invoice_pemasok",
  },
];

/** Shared tab bar for the three Pengeluaran reports; only allowed tabs render. */
export function LaporanNav({
  active,
  peran,
}: {
  active: LaporanTab;
  peran: Peran | null;
}) {
  const tabs = TABS.filter((tab) => cekIzin(peran, tab.aksi));
  if (tabs.length <= 1) return null;

  return (
    <nav
      aria-label="Pilih laporan pengeluaran"
      className="flex flex-wrap gap-[var(--space-3)] mb-[var(--space-4)]"
    >
      {tabs.map((tab) => (
        <Link
          aria-current={active === tab.key ? "page" : undefined}
          className={buttonVariants({
            variant: active === tab.key ? "default" : "outline",
          })}
          href={tab.href}
          key={tab.key}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
