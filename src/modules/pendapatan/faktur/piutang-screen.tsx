import Link from "next/link";

import { FormField, Input, PageHeader } from "@/components/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { NoPermissionState } from "@/components/ui/no-permission-state";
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
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { TanggalFilter } from "@/modules/pendapatan/shared/tanggal-filter";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { AGING_BUCKETS, PATH_FAKTUR } from "./constants";
import { formatRupiah, formatTanggal } from "./format";
import { getDaftarPiutang } from "./queries";
import { STATUS_FAKTUR_OPTIONS } from "./types";

type PiutangScreenProps = {
  profile: Profile;
  tanggal: string;
  cari?: string;
};

export async function PiutangScreen({
  profile,
  tanggal,
  cari,
}: PiutangScreenProps) {
  // AC-13: Penjualan tidak melihat piutang; hanya Accounting & Manajemen
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canViewPiutang) {
    return (
      <NoPermissionState
        requiredRole="Accounting atau Manajemen"
        teks="Peran Anda tidak berwenang melihat daftar piutang dan umur faktur."
      />
    );
  }

  const data = await getDaftarPiutang(tanggal, cari);

  return (
    <section
      aria-label="Daftar piutang dan umur"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description={`Posisi piutang usaha per tanggal laporan ${formatTanggal(data.tanggalLaporan)} dengan pengelompokan bucket umur jatuh tempo.`}
        title="Daftar Piutang & Umur Faktur"
      />

      <div className="grid gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
          <form
            className="flex flex-wrap items-end gap-[var(--space-3)]"
            method="GET"
          >
            <FormField id="tanggal" label="Tanggal laporan" name="tanggal">
              <TanggalFilter
                defaultValue={tanggal}
                id="tanggal"
                key={`tanggal-${tanggal}`}
                label="Tanggal laporan"
                name="tanggal"
              />
            </FormField>
            <FormField
              id="q"
              label="Cari pelanggan atau nomor faktur"
              name="q"
            >
              <Input
                defaultValue={cari ?? ""}
                id="q"
                name="q"
                placeholder="Nama pelanggan atau nomor faktur..."
                size="sm"
                type="search"
                wrapperClassName="min-w-60"
              />
            </FormField>
            <Button type="submit" variant="outline">
              Terapkan
            </Button>
          </form>

          <Link
            className={buttonVariants({ variant: "outline" })}
            href={PATH_FAKTUR}
          >
            Daftar faktur
          </Link>
        </div>

        <section
          aria-label="Ringkasan umur piutang"
          className="grid gap-[var(--space-4)] p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)]">
            <h2 className="m-0 font-semibold text-[color:var(--text-primary)] text-[length:var(--font-size-section)] leading-[var(--line-height-section)]">
              Ringkasan Umur Piutang (Aging)
            </h2>
            <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-label)] leading-[var(--line-height-label)] tabular-nums">
              Total Piutang Aktif: {formatRupiah(data.totalPiutang)}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-[var(--space-4)]">
            {AGING_BUCKETS.map((b) => (
              <div
                className="p-[var(--space-3)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-md)]"
                key={b.key}
              >
                <p className="m-0 text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]">
                  {b.label}
                </p>
                <p className="m-0 mt-[var(--space-2)] font-bold text-[color:var(--text-primary)] text-[length:var(--font-size-body)] leading-[var(--line-height-body)] tabular-nums">
                  {formatRupiah(data.totalsByBucket[b.key])}
                </p>
              </div>
            ))}
          </div>
        </section>

        <TableCardRoot size="sm">
          <TableCardHeader
            badge={`${data.rows.length} faktur`}
            description="Rincian faktur piutang terbuka dan pengelompokan umur."
            title="Daftar piutang terbuka"
          />
          <TableRoot aria-label="Daftar piutang dan umur faktur">
            <caption className="sr-only">Daftar piutang dan umur faktur</caption>
            <TableHeader>
              <TableHead id="nomor" label="No. Faktur" />
              <TableHead id="pelanggan" label="Pelanggan" />
              <TableHead id="tanggalFaktur" label="Tanggal Faktur" />
              <TableHead id="jatuhTempo" label="Jatuh Tempo" />
              <TableHead id="umurHari" label="Umur (Hari)" />
              <TableHead id="bucket" label="Bucket Umur" />
              <TableHead id="sisaPiutang" label="Sisa Piutang" />
              <TableHead id="status" label="Status" />
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableEmptyState
                  colSpan={8}
                  message="Tidak ada piutang terbuka per tanggal ini."
                />
              ) : (
                data.rows.map((r) => (
                  <TableRow id={r.id} key={r.id}>
                    <TableCell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={`${PATH_FAKTUR}/${encodeURIComponent(r.nomor)}`}
                      >
                        {r.nomor}
                      </Link>
                    </TableCell>
                    <TableCell>{r.pelangganNama}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatTanggal(r.tanggalFaktur)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatTanggal(r.jatuhTempo)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {r.umurHari} hari
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{r.bucketLabel}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatRupiah(r.sisaPiutang)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={r.status}
                        statuses={STATUS_FAKTUR_OPTIONS}
                      />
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
