import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

type LaporanNavProps = {
  active: "penjualan" | "piutang" | "kas";
  canViewPiutang: boolean;
  canViewKas: boolean;
};

export function LaporanNav({
  active,
  canViewPiutang,
  canViewKas,
}: LaporanNavProps) {
  const tab = (key: LaporanNavProps["active"], href: string, label: string) => (
    <Link
      aria-current={active === key ? "page" : undefined}
      className={buttonVariants({
        size: "sm",
        variant: active === key ? "default" : "outline",
      })}
      href={href}
    >
      {label}
    </Link>
  );

  return (
    <nav
      aria-label="Pilih laporan pendapatan"
      className="flex flex-wrap gap-[var(--space-2)]"
    >
      {tab("penjualan", "/pendapatan/laporan/penjualan", "Laporan Penjualan")}
      {canViewPiutang
        ? tab(
            "piutang",
            "/pendapatan/laporan/piutang",
            "Laporan Piutang & Umur",
          )
        : null}
      {canViewKas
        ? tab("kas", "/pendapatan/laporan/kas", "Laporan Penerimaan Kas")
        : null}
    </nav>
  );
}
