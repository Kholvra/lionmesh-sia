import Link from "next/link";
import { notFound } from "next/navigation";

import { Notice } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { PanelHeader } from "@/components/ui/panel-header";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PembayaranActions } from "./components/pembayaran-actions";
import { formatRupiah, formatTanggal, formatWaktu } from "./format";
import { getPembayaranDetail } from "./queries";
import { STATUS_PEMBAYARAN_OPTIONS, type PembayaranDetail } from "./types";
import {
  GRID_12_CLASS,
  HINT_CLASS,
  NUMERIC_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  SPAN_4_CLASS,
  SPAN_8_CLASS,
  STAT_CARD_CLASS,
  STAT_LABEL_CLASS,
  STATS_CLASS,
  STAT_VALUE_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
  TIMELINE_ACTION_CLASS,
  TIMELINE_CLASS,
  TIMELINE_ITEM_CLASS,
  TIMELINE_META_CLASS,
  TIMELINE_REASON_CLASS,
} from "./ui";

type PembayaranDetailScreenProps = {
  profile: Profile;
  idOrNomor: string;
};

export async function PembayaranDetailScreen({
  profile,
  idOrNomor,
}: PembayaranDetailScreenProps) {
  const canRecord = cekIzin(profile.peran, "catat_pembayaran_piutang");
  const canVerify = cekIzin(profile.peran, "verifikasi_pembayaran_piutang");
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canRecord && !canVerify && !canViewPiutang) {
    return (
      <ErrorState
        judul="Akses ditolak"
        teks="Anda tidak memiliki izin untuk melihat rincian penerimaan pembayaran pelanggan."
      />
    );
  }

  let detail: PembayaranDetail | null = null;
  try {
    detail = await getPembayaranDetail(idOrNomor);
  } catch {
    return (
      <ErrorState
        judul="Detail pembayaran gagal dimuat"
        teks="Terjadi kesalahan saat memuat rincian pembayaran. Coba muat ulang halaman ini."
      />
    );
  }

  if (!detail) {
    notFound();
  }

  const totalDialokasikan = detail.alokasi.reduce(
    (sum, item) => sum + item.nominal,
    0,
  );
  const isCreator = detail.createdBy === profile.id;

  return (
    <section
      aria-label={`Detail Pembayaran ${detail.nomor}`}
      className={PAGE_CLASS}
    >
      <PageHeader
        actions={
          <StatusBadge
            status={detail.status}
            statuses={STATUS_PEMBAYARAN_OPTIONS}
          />
        }
        breadcrumb={["Siklus Pendapatan", "Penerimaan Pembayaran", detail.nomor]}
        description={`Metode: ${detail.metode} · Referensi: ${detail.nomorReferensi ?? "-"} · Dicatat: ${formatWaktu(detail.createdAt)}`}
        title={detail.nomor}
      />

      <div className={STATS_CLASS}>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Pelanggan</p>
          <p className={STAT_VALUE_CLASS}>{detail.pelangganNama}</p>
          <p className={HINT_CLASS}>{detail.pelangganKode}</p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Tanggal & Metode</p>
          <p className={STAT_VALUE_CLASS}>{formatTanggal(detail.tanggal)}</p>
          <p className={HINT_CLASS}>
            {detail.metode}
            {detail.nomorReferensi ? ` (${detail.nomorReferensi})` : ""}
          </p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Nominal Diterima</p>
          <p className={`${STAT_VALUE_CLASS} ${NUMERIC_CLASS}`}>
            {formatRupiah(detail.nominal)}
          </p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Total Dialokasikan</p>
          <p className={`${STAT_VALUE_CLASS} ${NUMERIC_CLASS}`}>
            {formatRupiah(totalDialokasikan)}
          </p>
          <p className={HINT_CLASS}>
            {detail.alokasi.length} faktur teralokasi
          </p>
        </div>
      </div>

      <div className={GRID_12_CLASS}>
        <div className={SPAN_8_CLASS}>
          {detail.status === "DIBATALKAN" && detail.alasanBatal ? (
            <Notice className="mb-[var(--space-4)]" title="Dibatalkan" tone="error">
              {detail.alasanBatal}
            </Notice>
          ) : null}

          <div className={PANEL_CLASS}>
            <PanelHeader
              meta="Pembayaran dialokasikan otomatis ke faktur pelanggan terlama terlebih dahulu saat diverifikasi."
              title="Alokasi Pembayaran ke Faktur (FIFO)"
            />

            {detail.alokasi.length === 0 ? (
              <EmptyState
                judul="Belum ada alokasi faktur"
                teks={
                  detail.status === "DICATAT"
                    ? "Alokasi FIFO akan dihitung dan disimpan otomatis saat pembayaran diverifikasi."
                    : "Tidak ada alokasi faktur aktif pada pembayaran ini."
                }
                variant="compact"
              />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS}>Nomor Faktur</th>
                      <th className={TABLE_HEAD_CLASS}>Tanggal Faktur</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>
                        Dialokasikan
                      </th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>
                        Sisa Piutang
                      </th>
                      <th className={TABLE_HEAD_CLASS}>Status Faktur</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.alokasi.map((row) => (
                      <tr key={row.id}>
                        <td className={TABLE_CELL_CLASS}>
                          <Link
                            className="text-[color:var(--text-link)] no-underline hover:underline"
                            href={`/pendapatan/faktur/${encodeURIComponent(row.fakturNomor)}`}
                          >
                            {row.fakturNomor}
                          </Link>
                        </td>
                        <td className={TABLE_CELL_CLASS}>
                          {formatTanggal(row.tanggalFaktur)}
                        </td>
                        <td
                          className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS} font-semibold`}
                        >
                          {formatRupiah(row.nominal)}
                        </td>
                        <td
                          className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}
                        >
                          {formatRupiah(row.sisaFakturSaatIni)}
                        </td>
                        <td className={TABLE_CELL_CLASS}>{row.statusFaktur}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className={SPAN_4_CLASS}>
          <div className={PANEL_CLASS}>
            <PanelHeader
              meta="Verifikasi jurnal penerimaan & kontrol status"
              title="Informasi & Aksi"
            />

            <dl className="m-0 grid gap-[var(--space-3)]">
              <div className="flex justify-between gap-[var(--space-4)]">
                <dt className="text-[color:var(--text-secondary)]">Nomor BKM</dt>
                <dd className="m-0 font-semibold">{detail.nomor}</dd>
              </div>
              <div className="flex justify-between gap-[var(--space-4)]">
                <dt className="text-[color:var(--text-secondary)]">Status</dt>
                <dd className="m-0 font-semibold">{detail.status}</dd>
              </div>
              <div className="flex justify-between gap-[var(--space-4)]">
                <dt className="text-[color:var(--text-secondary)]">
                  Jurnal Penerimaan
                </dt>
                <dd className={`${NUMERIC_CLASS} m-0 font-semibold`}>
                  {detail.jurnalId ? detail.jurnalId.slice(0, 8) : "-"}
                </dd>
              </div>
              {detail.jurnalPembalikId ? (
                <div className="flex justify-between gap-[var(--space-4)]">
                  <dt className="text-[color:var(--text-secondary)]">
                    Jurnal Pembalik
                  </dt>
                  <dd className={`${NUMERIC_CLASS} m-0 font-semibold`}>
                    {detail.jurnalPembalikId.slice(0, 8)}
                  </dd>
                </div>
              ) : null}
            </dl>

            <PembayaranActions
              canRecord={canRecord}
              canVerify={canVerify}
              isCreator={isCreator}
              nomor={detail.nomor}
              pembayaranId={detail.id}
              status={detail.status}
            />
          </div>

          <div className={`${PANEL_CLASS} mt-[var(--space-6)]`}>
            <PanelHeader title="Riwayat Status" />

            {detail.riwayat.length === 0 ? (
              <EmptyState
                judul="Belum ada riwayat status"
                teks="Perubahan status pembayaran akan tampil di sini."
                variant="compact"
              />
            ) : (
              <ul className={TIMELINE_CLASS}>
                {detail.riwayat.map((item) => (
                  <li className={TIMELINE_ITEM_CLASS} key={item.id}>
                    <p className={TIMELINE_ACTION_CLASS}>
                      {item.status_asal ? `${item.status_asal} → ` : ""}
                      {item.status_tujuan}
                    </p>
                    <p className={TIMELINE_META_CLASS}>
                      Aksi: {item.aksi} · {formatWaktu(item.created_at)}
                    </p>
                    {item.alasan ? (
                      <p className={TIMELINE_REASON_CLASS}>{item.alasan}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
