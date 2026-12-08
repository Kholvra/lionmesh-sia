import Link from "next/link";

import { NoPermissionState, PageHeader } from "@/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TableBody,
  TableCardHeader,
  TableCardRoot,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { bolehLihatJurnalPengeluaran, daftarPeranJurnalPengeluaran } from "./akses";
import { formatUangPengeluaran, labelSumberPengeluaran } from "./format";
import { listJurnalPengeluaran } from "./queries";

type Props = {
  profile: Profile;
  sumberTipe?: string;
  cari?: string;
};

const FILTER_SUMBER = [
  { id: "SEMUA", label: "Semua sumber" },
  { id: "PENERIMAAN_BARANG", label: "Penerimaan barang" },
  { id: "INVOICE_PEMASOK", label: "Invoice pemasok" },
  { id: "PEMBAYARAN_PEMASOK", label: "Pembayaran pemasok" },
  { id: "PEMBALIKAN", label: "Pembalik" },
] as const;

function hrefSumber(sumber: string, cari: string): string {
  const params = new URLSearchParams();
  if (sumber !== "SEMUA") params.set("sumber", sumber);
  if (cari) params.set("q", cari);
  const query = params.toString();
  return query ? `/pengeluaran/jurnal?${query}` : "/pengeluaran/jurnal";
}

export async function JurnalPengeluaranScreen({
  profile,
  sumberTipe = "SEMUA",
  cari = "",
}: Props) {
  if (!bolehLihatJurnalPengeluaran(profile.peran)) {
    const peran = daftarPeranJurnalPengeluaran();
    return (
      <NoPermissionState
        judul="Jurnal pengeluaran tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat jurnal pengeluaran. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const rows = await listJurnalPengeluaran({ sumberTipe, q: cari });

  return (
    <section
      aria-label="Jurnal Pengeluaran"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Jejak jurnal otomatis dari QC lulus, pengakuan utang invoice pemasok, pembayaran pemasok, dan jurnal pembalik."
        title="Jurnal Pengeluaran"
      />

      <div className="grid gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-3)]">
          <nav
            aria-label="Filter sumber jurnal"
            className="flex flex-wrap gap-[var(--space-2)]"
          >
            {FILTER_SUMBER.map((sumber) => (
              <Link
                aria-current={sumberTipe === sumber.id ? "page" : undefined}
                className={buttonVariants({
                  variant: sumberTipe === sumber.id ? "default" : "outline",
                  size: "sm",
                })}
                href={hrefSumber(sumber.id, cari)}
                key={sumber.id}
              >
                {sumber.label}
              </Link>
            ))}
          </nav>

          <form
            action="/pengeluaran/jurnal"
            className="flex flex-wrap items-end gap-[var(--space-2)]"
            method="get"
          >
            {sumberTipe !== "SEMUA" ? (
              <input name="sumber" type="hidden" value={sumberTipe} />
            ) : null}
            <Input
              defaultValue={cari}
              id="cari-jurnal-pengeluaran"
              name="q"
              placeholder="Nomor sumber atau pemicu..."
            />
            <button
              className={buttonVariants({ variant: "outline", size: "sm" })}
              type="submit"
            >
              Cari
            </button>
          </form>
        </div>

        <TableCardRoot size="sm">
          <TableCardHeader
            badge={`${rows.length} jurnal`}
            description="Jurnal otomatis siklus pengeluaran pada buku besar."
            title="Daftar jurnal pengeluaran"
          />
          <TableRoot aria-label="Daftar jurnal pengeluaran">
            <caption className="sr-only">Daftar jurnal pengeluaran</caption>
            <TableHeader>
              <TableHead id="tanggal" label="Tanggal" />
              <TableHead id="sumber" label="Sumber" />
              <TableHead id="nomor" label="Nomor Transaksi Asal" />
              <TableHead id="pemicu" label="Pemicu" />
              <TableHead id="debit" label="Total Debit" />
              <TableHead id="kredit" label="Total Kredit" />
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableEmptyState
                  colSpan={6}
                  message="Tidak ada jurnal untuk sumber atau kata kunci yang dipilih."
                />
              ) : (
                rows.map((row) => (
                  <TableRow id={row.id} key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatTanggal(row.tanggal)}
                    </TableCell>
                    <TableCell>{labelSumberPengeluaran(row.sumberTipe)}</TableCell>
                    <TableCell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={`/pengeluaran/jurnal/${row.id}`}
                      >
                        {row.sumberNomor}
                      </Link>
                    </TableCell>
                    <TableCell>{row.sumberPemicu}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatUangPengeluaran(row.totalDebit)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatUangPengeluaran(row.totalKredit)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </TableRoot>
        </TableCardRoot>
      </div>
    </section>
  );
}
