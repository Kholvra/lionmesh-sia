import Link from "next/link";
import { notFound } from "next/navigation";

import { EmptyState, ErrorState, PageHeader, PanelHeader } from "@/components/ui";
import { Notice } from "@/components/ui/alert";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { FakturActions } from "./components/faktur-actions";
import { formatAngka, formatRupiah, formatTanggal, formatWaktu } from "./format";
import { getFakturDetail } from "./queries";
import { STATUS_FAKTUR_OPTIONS, type FakturDetail } from "./types";
import {
  GRID_12_CLASS,
  META_CLASS,
  NUMERIC_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  SPAN_4_CLASS,
  SPAN_8_CLASS,
  STAT_CARD_CLASS,
  STAT_LABEL_CLASS,
  STAT_VALUE_CLASS,
  STATS_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_VIEWPORT_CLASS,
  TIMELINE_ACTION_CLASS,
  TIMELINE_CLASS,
  TIMELINE_ITEM_CLASS,
  TIMELINE_META_CLASS,
  TIMELINE_REASON_CLASS,
  TOTAL_ROW_CLASS,
  TOTAL_ROW_STRONG_CLASS,
  TOTALS_CLASS,
} from "./ui";

type FakturDetailScreenProps = {
  profile: Profile;
  idOrNomor: string;
};

export async function FakturDetailScreen({
  profile,
  idOrNomor,
}: FakturDetailScreenProps) {
  const canIssue = cekIzin(profile.peran, "terbitkan_faktur");
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canIssue && !canViewPiutang) {
    return (
      <section aria-label="Detail faktur" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki izin untuk melihat rincian faktur dan piutang penjualan."
          variant="compact"
        />
      </section>
    );
  }

  let detail: FakturDetail | null;
  try {
    detail = await getFakturDetail(idOrNomor);
  } catch {
    return (
      <section aria-label="Detail faktur" className={PAGE_CLASS}>
        <ErrorState
          judul="Detail faktur gagal dimuat"
          teks="Terjadi kendala saat mengambil rincian faktur. Silakan coba lagi nanti."
          variant="compact"
        />
      </section>
    );
  }

  if (!detail) {
    notFound();
  }

  return (
    <section aria-label={`Detail Faktur ${detail.nomor}`} className={PAGE_CLASS}>
      <PageHeader
        actions={<StatusBadge status={detail.status} statuses={STATUS_FAKTUR_OPTIONS} />}
        breadcrumb={["Siklus Pendapatan", "Faktur Penjualan", detail.nomor]}
        description={
          <>
            Surat Jalan:{" "}
            <Link
              href={`/pendapatan/pengiriman/${encodeURIComponent(detail.pengirimanNomor)}`}
            >
              {detail.pengirimanNomor}
            </Link>{" "}
            · Pesanan:{" "}
            <Link href={`/pendapatan/pesanan/${detail.pesananId}`}>
              {detail.pesananNomor}
            </Link>{" "}
            · No. Faktur Pajak: {detail.nomorFakturPajak ?? "-"}
          </>
        }
        title={detail.nomor}
      />

      <div className={STATS_CLASS}>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Pelanggan</p>
          <p className={STAT_VALUE_CLASS}>{detail.pelangganNama}</p>
          <p className={META_CLASS}>{detail.pelangganKode}</p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Tanggal & Jatuh Tempo</p>
          <p className={STAT_VALUE_CLASS}>{formatTanggal(detail.tanggalFaktur)}</p>
          <p className={META_CLASS}>
            Jatuh tempo: {formatTanggal(detail.jatuhTempo)} ({detail.terminHari} hari)
          </p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Total Faktur</p>
          <p className={`${STAT_VALUE_CLASS} ${NUMERIC_CLASS}`}>
            {formatRupiah(detail.total)}
          </p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Sisa Piutang</p>
          <p className={`${STAT_VALUE_CLASS} ${NUMERIC_CLASS}`}>
            {formatRupiah(detail.sisaPiutang)}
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

          <section aria-labelledby="rincian-barang" className={PANEL_CLASS}>
            <PanelHeader
              id="rincian-barang"
              meta={`Tarif PPN berlaku ${(detail.tarifPpn * 100).toFixed(0)}%`}
              title="Rincian Barang & Pajak"
            />

            {detail.items.length === 0 ? (
              <EmptyState judul="Belum ada barang pada faktur ini." variant="inline" />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS}>Produk</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Jumlah</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Harga</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Diskon</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>DPP</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>PPN</th>
                      <th className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((it) => (
                      <tr key={it.id}>
                        <td className={TABLE_CELL_CLASS}>
                          <div className="font-medium">{it.produkNama}</div>
                          <div className={META_CLASS}>
                            {it.produkKode} · {it.satuanKode}
                          </div>
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatAngka(it.qty)}
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatRupiah(it.hargaSatuan)}
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatAngka(it.diskonPersen)}%
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatRupiah(it.dpp)}
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatRupiah(it.ppn)}
                        </td>
                        <td className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}>
                          {formatRupiah(it.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="ms-auto mt-[var(--space-5)] w-full max-w-[var(--dialog-form-width)] border-t-[length:var(--border-width-default)] border-solid border-t-[var(--border-subtle)] pt-[var(--space-4)]">
              <dl className={TOTALS_CLASS}>
                <div className={TOTAL_ROW_CLASS}>
                  <dt>DPP</dt>
                  <dd className={NUMERIC_CLASS}>{formatRupiah(detail.dpp)}</dd>
                </div>
                <div className={TOTAL_ROW_CLASS}>
                  <dt>PPN ({(detail.tarifPpn * 100).toFixed(0)}%)</dt>
                  <dd className={NUMERIC_CLASS}>{formatRupiah(detail.ppn)}</dd>
                </div>
                <div className={TOTAL_ROW_STRONG_CLASS}>
                  <dt>Total Faktur</dt>
                  <dd className={NUMERIC_CLASS}>{formatRupiah(detail.total)}</dd>
                </div>
              </dl>
            </div>
          </section>
        </div>

        <div className={SPAN_4_CLASS}>
          <section aria-labelledby="riwayat-status" className={PANEL_CLASS}>
            <PanelHeader
              id="riwayat-status"
              meta="Jejak audit dokumen (terbaru dulu)"
              title="Riwayat Status & Jurnal"
            />

            {detail.riwayat.length === 0 ? (
              <EmptyState judul="Belum ada catatan riwayat." variant="inline" />
            ) : (
              <ul className={TIMELINE_CLASS}>
                {detail.riwayat.map((r) => (
                  <li className={TIMELINE_ITEM_CLASS} key={r.id}>
                    <p className={TIMELINE_ACTION_CLASS}>
                      {r.status_asal ? `${r.status_asal} → ` : ""}
                      {r.status_tujuan}
                    </p>
                    <p className={TIMELINE_META_CLASS}>
                      Aksi: {r.aksi} · {formatWaktu(r.created_at)}
                    </p>
                    {r.alasan ? (
                      <p className={TIMELINE_REASON_CLASS}>{r.alasan}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <FakturActions
        canIssue={canIssue}
        fakturId={detail.id}
        initialNomorFakturPajak={detail.nomorFakturPajak}
        nomor={detail.nomor}
        status={detail.status}
      />
    </section>
  );
}
