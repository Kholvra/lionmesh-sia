import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  FormField,
  Input,
  NoPermissionState,
  Notice,
  PageHeader,
  Ringkasan,
  Table,
  TableCard,
} from "@/components/ui";
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { validasiTanggalLaporan } from "./calc";
import { LaporanNav } from "./components/laporan-nav";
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
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        actions={
          <LaporanNav
            active="piutang"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        }
        breadcrumb={["Siklus Pendapatan", "Laporan", "Piutang & Umur"]}
        description="Posisi sisa piutang tiap faktur per tanggal laporan dengan pengelompokan umur jatuh tempo."
        title="Laporan Piutang & Umur"
      />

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
          <Input
            defaultValue={selectedTanggal}
            id="tanggal-piutang"
            max={todayIso}
            name="tanggal"
            type="date"
          />
        </FormField>
        <Button type="submit">Tampilkan</Button>
      </form>

      {validationError ? (
        <Notice nada="bahaya" title="Tanggal laporan tidak valid">
          {validationError}
        </Notice>
      ) : data && data.rows.length === 0 ? (
        <EmptyState
          actionHref="/pendapatan/laporan/piutang"
          actionLabel="Lihat tanggal berjalan"
          judul="Belum ada piutang terbuka"
          teks="Tidak ada faktur dengan sisa piutang pada tanggal ini."
          variant="compact"
        />
      ) : data ? (
        <>
          <Ringkasan
            items={[
              {
                label: `Total piutang terbuka per ${formatTanggal(data.tanggalLaporan)}`,
                nilai: formatUang(data.totalPiutang),
              },
            ]}
          />

          <TableCard.Root>
            <TableCard.Header title="Ringkasan Kelompok Umur Piutang" />
            <Table aria-label="Ringkasan kelompok umur piutang" size="sm">
              <Table.Header>
                <Table.Head id="bucket" label="Kelompok Umur" />
                <Table.Head align="right" id="jumlah" label="Jumlah Faktur" />
                <Table.Head align="right" id="total" label="Total Sisa Piutang" />
              </Table.Header>
              <Table.Body>
                {data.buckets.map((b) => (
                  <Table.Row id={b.key} key={b.key}>
                    <Table.Cell>{b.label}</Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {b.jumlahFaktur}
                    </Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatUang(b.totalSisa)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </TableCard.Root>

          <TableCard.Root>
            <TableCard.Header title="Rincian Faktur Piutang Terbuka" />
            <Table aria-label="Rincian faktur piutang terbuka" size="sm">
              <Table.Header>
                <Table.Head id="nomor" label="Nomor Faktur" />
                <Table.Head id="pelanggan" label="Pelanggan" />
                <Table.Head id="tanggal-faktur" label="Tanggal Faktur" />
                <Table.Head id="jatuh-tempo" label="Jatuh Tempo" />
                <Table.Head align="right" id="umur" label="Umur (Hari)" />
                <Table.Head id="bucket" label="Kelompok Umur" />
                <Table.Head align="right" id="sisa" label="Sisa Piutang" />
              </Table.Header>
              <Table.Body>
                {data.rows.map((row) => (
                  <Table.Row id={row.id} key={row.id}>
                    <Table.Cell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={`/pendapatan/faktur/${encodeURIComponent(row.nomor)}`}
                      >
                        {row.nomor}
                      </Link>
                    </Table.Cell>
                    <Table.Cell>
                      <span className="font-medium">{row.pelangganNama}</span>
                      <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                        {row.pelangganKode}
                      </span>
                    </Table.Cell>
                    <Table.Cell>{formatTanggal(row.tanggalFaktur)}</Table.Cell>
                    <Table.Cell>{formatTanggal(row.jatuhTempo)}</Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {row.umurHari > 0 ? `+${row.umurHari}` : row.umurHari}
                    </Table.Cell>
                    <Table.Cell>{row.bucketLabel}</Table.Cell>
                    <Table.Cell align="right" className="font-semibold tabular-nums">
                      {formatUang(row.sisaPiutang)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </TableCard.Root>
        </>
      ) : null}
    </div>
  );
}
