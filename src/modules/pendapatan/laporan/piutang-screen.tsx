import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  FormField,
  NoPermissionState,
  Notice,
  PageHeader,
  Ringkasan,
} from "@/components/ui";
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
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { validasiTanggalLaporan } from "./calc";
import { LaporanNav } from "./components/laporan-nav";
import { TanggalFilter } from "@/modules/pendapatan/shared/tanggal-filter";
import { formatUang } from "./format";
import { getLaporanPiutang } from "./queries";

type PiutangLaporanScreenProps = {
  profile: Profile;
  tanggal?: string;
};

export async function PiutangLaporanScreen({
  profile,
  tanggal,
}: PiutangLaporanScreenProps) {
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");
  const canViewKas = cekIzin(profile.peran, "lihat_laporan_kas");

  if (!canViewPiutang) {
    const peran = MATRIKS_IZIN.lihat_piutang.join(", ");
    return (
      <NoPermissionState
        judul="Laporan piutang tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat laporan piutang dan umur faktur. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const selectedTanggal = tanggal ?? todayIso;
  const validationError = validasiTanggalLaporan(selectedTanggal, todayIso);

  const data = validationError
    ? null
    : await getLaporanPiutang(selectedTanggal);

  return (
    <section
      aria-label="Laporan Piutang & Umur"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Posisi sisa piutang tiap faktur per tanggal laporan dengan pengelompokan umur jatuh tempo."
        title="Laporan Piutang & Umur"
      />

      <div className="grid gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
          <form
            action="/pendapatan/laporan/piutang"
            className="flex flex-wrap items-end gap-[var(--space-3)]"
            method="GET"
          >
            <FormField
              id="tanggal-piutang"
              label="Tanggal Laporan"
              name="tanggal"
            >
              <TanggalFilter
                defaultValue={selectedTanggal}
                id="tanggal-piutang"
                key={`tanggal-${selectedTanggal}`}
                label="Tanggal Laporan"
                max={todayIso}
                name="tanggal"
              />
            </FormField>
            <Button type="submit" variant="outline">
              Tampilkan
            </Button>
          </form>

          <LaporanNav
            active="piutang"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        </div>

        {validationError ? (
          <Notice nada="bahaya" title="Tanggal laporan tidak valid">
            {validationError}
          </Notice>
        ) : data ? (
          <div className="grid gap-[var(--space-6)]">
            <Ringkasan
              items={[
                {
                  label: `Total piutang terbuka per ${formatTanggal(data.tanggalLaporan)}`,
                  nilai: formatUang(data.totalPiutang),
                },
              ]}
            />

            <TableCardRoot size="sm">
              <TableCardHeader title="Ringkasan Kelompok Umur Piutang" />
              <TableRoot aria-label="Ringkasan kelompok umur piutang">
                <TableHeader>
                  <TableHead id="bucket" label="Kelompok Umur" />
                  <TableHead id="jumlah" label="Jumlah Faktur" />
                  <TableHead id="total" label="Total Sisa Piutang" />
                </TableHeader>
                <TableBody>
                  {data.buckets.map((b) => (
                    <TableRow id={b.key} key={b.key}>
                      <TableCell>{b.label}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {b.jumlahFaktur}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {formatUang(b.totalSisa)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </TableRoot>
            </TableCardRoot>

            <TableCardRoot size="sm">
              <TableCardHeader title="Rincian Faktur Piutang Terbuka" />
              <TableRoot aria-label="Rincian faktur piutang terbuka">
                <TableHeader>
                  <TableHead id="nomor" label="Nomor Faktur" />
                  <TableHead id="pelanggan" label="Pelanggan" />
                  <TableHead id="tanggal-faktur" label="Tanggal Faktur" />
                  <TableHead id="jatuh-tempo" label="Jatuh Tempo" />
                  <TableHead id="umur" label="Umur (Hari)" />
                  <TableHead id="bucket" label="Kelompok Umur" />
                  <TableHead id="sisa" label="Sisa Piutang" />
                </TableHeader>
                <TableBody>
                  {data.rows.length === 0 ? (
                    <TableEmptyState
                      colSpan={7}
                      message="Tidak ada faktur dengan sisa piutang pada tanggal ini."
                    />
                  ) : (
                    data.rows.map((row) => (
                      <TableRow id={row.id} key={row.id}>
                        <TableCell>
                          <Link
                            className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                            href={`/pendapatan/faktur/${encodeURIComponent(row.nomor)}`}
                          >
                            {row.nomor}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">{row.pelangganNama}</span>
                          <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                            {row.pelangganKode}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatTanggal(row.tanggalFaktur)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatTanggal(row.jatuhTempo)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {row.umurHari > 0 ? `+${row.umurHari}` : row.umurHari}
                        </TableCell>
                        <TableCell>{row.bucketLabel}</TableCell>
                        <TableCell className="whitespace-nowrap font-semibold tabular-nums">
                          {formatUang(row.sisaPiutang)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>
          </div>
        ) : null}
      </div>
    </section>
  );
}
