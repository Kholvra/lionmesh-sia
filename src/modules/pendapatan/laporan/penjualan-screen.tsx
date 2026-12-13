import Link from "next/link";

import {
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
import { TanggalFilter } from "@/modules/pendapatan/shared/tanggal-filter";
import { rentangBulanBerjalan, validasiRentangTanggal } from "./calc";
import { LaporanNav } from "./components/laporan-nav";
import {
  formatUang,
  labelJenisDokumen,
  labelStatusDokumen,
} from "./format";
import { getLaporanPenjualan } from "./queries";

type PenjualanScreenProps = {
  profile: Profile;
  dari?: string;
  sampai?: string;
};

function formatAngka(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 4,
  }).format(value);
}

export async function PenjualanScreen({
  profile,
  dari: dariParam,
  sampai: sampaiParam,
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
  const bawaan = rentangBulanBerjalan(todayIso);
  const dari = dariParam?.trim() || bawaan.dari;
  const sampai = sampaiParam?.trim() || bawaan.sampai;
  const validationError = validasiRentangTanggal(dari, sampai, todayIso);

  const data = validationError
    ? null
    : await getLaporanPenjualan(dari, sampai);

  return (
    <section
      aria-label="Laporan Penjualan"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Total penjualan neto retur pada rentang tanggal, beserta rincian per pelanggan dan per produk, rekonsiliasi dengan buku besar akun penjualan."
        title="Laporan Penjualan"
      />

      <div className="grid gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
          <div
            aria-labelledby="periode-penjualan-label"
            className="flex flex-wrap items-end gap-[var(--space-3)]"
            role="group"
          >
            <div className="grid gap-[var(--space-2)]">
              <span
                className="text-[length:var(--font-size-label)] font-semibold text-[color:var(--text-primary)] leading-[var(--line-height-label)]"
                id="periode-penjualan-label"
              >
                Periode
              </span>
              <div className="flex items-center gap-[var(--space-2)]">
                <TanggalFilter
                  defaultValue={dari}
                  id="dari-penjualan"
                  key={`dari-${dari}`}
                  label="Periode awal"
                  max={sampai}
                  name="dari"
                />
                <span aria-hidden="true">–</span>
                <TanggalFilter
                  defaultValue={sampai}
                  id="sampai-penjualan"
                  key={`sampai-${sampai}`}
                  label="Periode akhir"
                  max={todayIso}
                  name="sampai"
                />
              </div>
            </div>
          </div>

          <LaporanNav
            active="penjualan"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        </div>

        {validationError ? (
          <Notice nada="bahaya" title="Rentang tanggal tidak valid">
            {validationError}
          </Notice>
        ) : data ? (
          <div className="grid gap-[var(--space-6)]">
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

            <TableCardRoot size="sm">
              <TableCardHeader
                description={`Neto retur berdasarkan faktur dan kredit memo periode ${data.periode}`}
                title="Rincian per Pelanggan"
              />
              <TableRoot aria-label="Rincian penjualan per pelanggan">
                <TableHeader>
                  <TableHead id="pelanggan" label="Pelanggan" />
                  <TableHead id="dpp-faktur" label="DPP Faktur" />
                  <TableHead id="dpp-retur" label="DPP Retur" />
                  <TableHead id="neto" label="Penjualan Neto" />
                </TableHeader>
                <TableBody>
                  {data.perPelanggan.length === 0 ? (
                    <TableEmptyState
                      colSpan={4}
                      message="Belum ada penjualan per pelanggan pada periode ini."
                    />
                  ) : (
                    data.perPelanggan.map((row) => (
                      <TableRow id={row.pelangganId} key={row.pelangganId}>
                        <TableCell>
                          <span className="font-medium">{row.pelangganNama}</span>
                          <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                            {row.pelangganKode}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatUang(row.dppFaktur)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatUang(row.dppRetur)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-semibold tabular-nums">
                          {formatUang(row.penjualanNeto)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>

            <TableCardRoot size="sm">
              <TableCardHeader title="Rincian per Produk" />
              <TableRoot aria-label="Rincian penjualan per produk">
                <TableHeader>
                  <TableHead id="produk" label="Produk" />
                  <TableHead id="qty" label="Jumlah Terjual (neto retur)" />
                  <TableHead id="dpp" label="DPP Neto (setelah retur)" />
                </TableHeader>
                <TableBody>
                  {data.perProduk.length === 0 ? (
                    <TableEmptyState
                      colSpan={3}
                      message="Belum ada penjualan per produk pada periode ini."
                    />
                  ) : (
                    data.perProduk.map((row) => (
                      <TableRow id={row.produkId} key={row.produkId}>
                        <TableCell>
                          <span className="font-medium">{row.produkNama}</span>
                          <span className="block text-[length:var(--font-size-caption)] text-[color:var(--text-muted)]">
                            {row.produkKode}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatAngka(row.qtyTerjual)} {row.satuanKode}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatUang(row.dppPenjualan)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>

            <TableCardRoot size="sm">
              <TableCardHeader
                description="Dokumen batal tetap tercatat dengan nilai nol."
                title="Daftar Dokumen Periode"
              />
              <TableRoot aria-label="Daftar dokumen penjualan periode ini">
                <TableHeader>
                  <TableHead id="jenis" label="Jenis" />
                  <TableHead id="nomor" label="Nomor" />
                  <TableHead id="tanggal" label="Tanggal" />
                  <TableHead id="pelanggan" label="Pelanggan" />
                  <TableHead id="status" label="Status" />
                  <TableHead id="dpp" label="DPP" />
                </TableHeader>
                <TableBody>
                  {data.dokumen.length === 0 ? (
                    <TableEmptyState
                      colSpan={6}
                      message="Tidak ada faktur atau retur yang selesai pada periode ini."
                    />
                  ) : (
                    data.dokumen.map((d) => (
                      <TableRow id={`${d.jenis}-${d.id}`} key={`${d.jenis}-${d.id}`}>
                        <TableCell>{labelJenisDokumen(d.jenis)}</TableCell>
                        <TableCell>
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
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatTanggal(d.tanggal)}
                        </TableCell>
                        <TableCell>{d.pelangganNama}</TableCell>
                        <TableCell>{labelStatusDokumen(d.status)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatUang(d.dpp)}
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
