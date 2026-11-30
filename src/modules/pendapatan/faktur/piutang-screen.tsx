import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  PanelHeader,
} from "@/components/ui";

import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { AGING_BUCKETS, PATH_FAKTUR } from "./constants";
import { formatRupiah, formatTanggal } from "./format";
import { getDaftarPiutang } from "./queries";
import { STATUS_FAKTUR_OPTIONS, type PiutangSummaryData } from "./types";
import {
  FILTER_BAR_CLASS,
  NUMERIC_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  STAT_LABEL_CLASS,
  STAT_VALUE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
} from "./ui";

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
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canViewPiutang) {
    return (
      <section aria-label="Daftar piutang" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki izin untuk melihat daftar piutang dan umur faktur."
          variant="compact"
        />
      </section>
    );
  }

  let data: PiutangSummaryData;
  try {
    data = await getDaftarPiutang(tanggal, cari);
  } catch {
    return (
      <section aria-label="Daftar piutang" className={PAGE_CLASS}>
        <ErrorState
          judul="Data piutang gagal dimuat"
          teks="Terjadi kendala saat mengambil daftar piutang dan umur faktur. Silakan coba lagi nanti."
          variant="compact"
        />
      </section>
    );
  }

  return (
    <section aria-label="Daftar piutang dan umur" className={PAGE_CLASS}>
      <PageHeader
        actions={
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={PATH_FAKTUR}
          >
            ← Daftar Faktur
          </Link>
        }
        breadcrumb={["Siklus Pendapatan", "Faktur Penjualan", "Piutang & Umur Faktur"]}
        description={
          <>
            Posisi piutang usaha per tanggal laporan {formatTanggal(data.tanggalLaporan)}{" "}
            dengan pengelompokan bucket umur jatuh tempo.
          </>
        }
        title="Daftar Piutang & Umur Faktur"
      />

      <section aria-label="Filter piutang" className={PANEL_CLASS}>
        <form className={FILTER_BAR_CLASS} method="GET">
          <div className="min-w-0 flex-1">
            <FormField label="Tanggal Laporan" name="tanggal">
              <Input defaultValue={tanggal} type="date" />
            </FormField>
          </div>
          <div className="min-w-0 flex-1">
            <FormField label="Cari Pelanggan / Nomor Faktur" name="q">
              <Input
                defaultValue={cari ?? ""}
                placeholder="Nama pelanggan atau nomor faktur..."
                type="search"
              />
            </FormField>
          </div>
          <Button type="submit">Terapkan</Button>
        </form>
      </section>

      <section aria-labelledby="aging-summary" className={`${PANEL_CLASS} mt-[var(--space-6)]`}>
        <PanelHeader
          id="aging-summary"
          meta={`Total Piutang Aktif: ${formatRupiah(data.totalPiutang)}`}
          title="Ringkasan Umur Piutang"
        />

        <div className="grid grid-cols-2 gap-[var(--space-4)] lg:grid-cols-5">
          {AGING_BUCKETS.map((b) => (
            <div
              className="rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] p-[var(--space-3)]"
              key={b.key}
            >
              <p className={STAT_LABEL_CLASS}>{b.label}</p>
              <p className={`${STAT_VALUE_CLASS} ${NUMERIC_CLASS}`}>
                {formatRupiah(data.totalsByBucket[b.key])}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="daftar-piutang" className={`${PANEL_CLASS} mt-[var(--space-6)]`}>
        <PanelHeader id="daftar-piutang" title="Rincian Piutang per Faktur" />

        {data.rows.length === 0 ? (
          <EmptyState
            judul="Tidak ada piutang terbuka per tanggal ini."
            variant="inline"
          />
        ) : (
          <div className={TABLE_VIEWPORT_CLASS}>
            <table className={TABLE_CLASS}>
              <thead>
                <tr>
                  <th className={TABLE_HEAD_CLASS}>No. Faktur</th>
                  <th className={TABLE_HEAD_CLASS}>Pelanggan</th>
                  <th className={TABLE_HEAD_CLASS}>Tanggal Faktur</th>
                  <th className={TABLE_HEAD_CLASS}>Jatuh Tempo</th>
                  <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Umur (Hari)</th>
                  <th className={TABLE_HEAD_CLASS}>Bucket Umur</th>
                  <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Sisa Piutang</th>
                  <th className={TABLE_HEAD_CLASS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${TABLE_CELL_CLASS} font-semibold`}>
                      <Link href={`${PATH_FAKTUR}/${encodeURIComponent(r.nomor)}`}>
                        {r.nomor}
                      </Link>
                    </td>
                    <td className={TABLE_CELL_CLASS}>{r.pelangganNama}</td>
                    <td className={TABLE_CELL_CLASS}>{formatTanggal(r.tanggalFaktur)}</td>
                    <td className={TABLE_CELL_CLASS}>{formatTanggal(r.jatuhTempo)}</td>
                    <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                      {r.umurHari > 0 ? `+${r.umurHari}` : r.umurHari}
                    </td>
                    <td className={TABLE_CELL_CLASS}>{r.bucketLabel}</td>
                    <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                      {formatRupiah(r.sisaPiutang)}
                    </td>
                    <td className={TABLE_CELL_CLASS}>
                      <StatusBadge
                        status={r.status}
                        statuses={STATUS_FAKTUR_OPTIONS}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
