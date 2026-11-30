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
import { validasiPeriodeBulan } from "./calc";
import { LaporanNav } from "./components/laporan-nav";
import {
  formatUang,
  labelJenisDokumen,
  labelStatusDokumen,
} from "./format";
import { getLaporanPenjualan } from "./queries";

type PenjualanScreenProps = {
  profile: Profile;
  periode?: string;
};

function formatAngka(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 4,
  }).format(value);
}

export async function PenjualanScreen({
  profile,
  periode,
}: PenjualanScreenProps) {
  const canViewPenjualan = cekIzin(profile.peran, "lihat_laporan_penjualan");
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");
  const canViewKas = cekIzin(profile.peran, "lihat_laporan_kas");

  if (!canViewPenjualan) {
    const peran = MATRIKS_IZIN.lihat_laporan_penjualan.join(", ");
    return (
      <NoPermissionState
        judul="Laporan penjualan tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat laporan penjualan. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const selectedPeriode = periode ?? todayIso.slice(0, 7);
  const validationError = validasiPeriodeBulan(selectedPeriode, todayIso);

  const data = validationError
    ? null
    : await getLaporanPenjualan(selectedPeriode);

  return (
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        actions={
          <LaporanNav
            active="penjualan"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        }
        breadcrumb={["Siklus Pendapatan", "Laporan", "Penjualan"]}
        description="Total penjualan neto retur per bulan beserta rincian per pelanggan dan per produk, rekonsiliasi dengan buku besar akun penjualan."
        title="Laporan Penjualan"
      />

      <form
        action="/pendapatan/laporan/penjualan"
        className="flex flex-wrap items-end gap-[var(--space-3)]"
        method="GET"
      >
        <FormField
          id="periode-penjualan"
          label="Periode (Bulan)"
          name="periode"
        >
          <Input
            defaultValue={selectedPeriode}
            id="periode-penjualan"
            max={todayIso.slice(0, 7)}
            name="periode"
            type="month"
          />
        </FormField>
        <Button type="submit">Tampilkan</Button>
      </form>

      {validationError ? (
        <Notice nada="bahaya" title="Periode tidak valid">
          {validationError}
        </Notice>
      ) : data && data.dokumen.length === 0 ? (
        <EmptyState
          actionHref="/pendapatan/laporan/penjualan"
          actionLabel="Lihat periode berjalan"
          judul="Belum ada penjualan"
          teks="Tidak ada faktur atau retur yang selesai pada periode ini."
          variant="compact"
        />
      ) : data ? (
        <>
          <Ringkasan
            items={[
              { label: "Total DPP faktur", nilai: formatUang(data.totalDppFaktur) },
              {
                label: "Pengurang retur (DPP)",
                nilai: formatUang(data.totalDppRetur),
              },
              {
                label: "Penjualan neto",
                nilai: formatUang(data.totalPenjualanNeto),
              },
              {
                label: "Buku besar (akun penjualan)",
                nilai: formatUang(data.totalPenjualanBukuBesar),
              },
            ]}
          />

          <TableCard.Root>
            <TableCard.Header
              description={`Neto retur berdasarkan faktur dan kredit memo periode ${data.periode}`}
              title="Rincian per Pelanggan"
            />
            <Table aria-label="Rincian penjualan per pelanggan" size="sm">
              <Table.Header>
                <Table.Head id="pelanggan" label="Pelanggan" />
                <Table.Head align="right" id="dpp-faktur" label="DPP Faktur" />
                <Table.Head align="right" id="dpp-retur" label="DPP Retur" />
                <Table.Head align="right" id="neto" label="Penjualan Neto" />
              </Table.Header>
              <Table.Body>
                {data.perPelanggan.map((row) => (
                  <Table.Row id={row.pelangganId} key={row.pelangganId}>
                    <Table.Cell>
                      <span className="font-medium">{row.pelangganNama}</span>
                      <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                        {row.pelangganKode}
                      </span>
                    </Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatUang(row.dppFaktur)}
                    </Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatUang(row.dppRetur)}
                    </Table.Cell>
                    <Table.Cell align="right" className="font-semibold tabular-nums">
                      {formatUang(row.penjualanNeto)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </TableCard.Root>

          <TableCard.Root>
            <TableCard.Header title="Rincian per Produk" />
            <Table aria-label="Rincian penjualan per produk" size="sm">
              <Table.Header>
                <Table.Head id="produk" label="Produk" />
                <Table.Head align="right" id="qty" label="Jumlah Terjual" />
                <Table.Head align="right" id="dpp" label="DPP Penjualan" />
              </Table.Header>
              <Table.Body>
                {data.perProduk.map((row) => (
                  <Table.Row id={row.produkId} key={row.produkId}>
                    <Table.Cell>
                      <span className="font-medium">{row.produkNama}</span>
                      <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                        {row.produkKode}
                      </span>
                    </Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatAngka(row.qtyTerjual)}
                    </Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatUang(row.dppPenjualan)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </TableCard.Root>

          <TableCard.Root>
            <TableCard.Header
              description="Dokumen batal tetap tercatat dengan nilai nol."
              title="Daftar Dokumen Periode"
            />
            <Table aria-label="Daftar dokumen penjualan periode ini" size="sm">
              <Table.Header>
                <Table.Head id="jenis" label="Jenis" />
                <Table.Head id="nomor" label="Nomor" />
                <Table.Head id="tanggal" label="Tanggal" />
                <Table.Head id="pelanggan" label="Pelanggan" />
                <Table.Head id="status" label="Status" />
                <Table.Head align="right" id="dpp" label="DPP" />
              </Table.Header>
              <Table.Body>
                {data.dokumen.map((d) => (
                  <Table.Row id={`${d.jenis}-${d.id}`} key={`${d.jenis}-${d.id}`}>
                    <Table.Cell>{labelJenisDokumen(d.jenis)}</Table.Cell>
                    <Table.Cell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={
                          d.jenis === "FAKTUR"
                            ? `/pendapatan/faktur/${encodeURIComponent(d.nomor)}`
                            : `/pendapatan/retur/${encodeURIComponent(d.nomor)}`
                        }
                      >
                        {d.nomor}
                      </Link>
                    </Table.Cell>
                    <Table.Cell>{formatTanggal(d.tanggal)}</Table.Cell>
                    <Table.Cell>{d.pelangganNama}</Table.Cell>
                    <Table.Cell>{labelStatusDokumen(d.status)}</Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatUang(d.dpp)}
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
