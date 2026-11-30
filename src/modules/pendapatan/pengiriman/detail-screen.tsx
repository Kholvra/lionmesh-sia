import Link from "next/link";
import { notFound } from "next/navigation";

import {
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  PanelHeader,
} from "@/components/ui";
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { PengirimanActions } from "./components/pengiriman-actions";
import { formatAngka, formatTanggal, formatWaktu } from "./format";
import { getPengirimanDetail } from "./queries";
import { STATUS_PENGIRIMAN_OPTIONS, type PengirimanDetail } from "./types";
import {
  BODY_CLASS,
  GRID_12_CLASS,
  HINT_CLASS,
  NUMERIC_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  RIGHT_CLASS,
  SPAN_4_CLASS,
  SPAN_8_CLASS,
  STAT_CARD_CLASS,
  STAT_KPI_CLASS,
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
} from "./ui";

type PengirimanDetailScreenProps = {
  profile: Profile;
  idOrNomor: string;
};

export async function PengirimanDetailScreen({
  profile,
  idOrNomor,
}: PengirimanDetailScreenProps) {
  const peranDikenal = Object.values(MATRIKS_IZIN).some((daftar) =>
    (daftar as readonly string[]).includes(profile.peran as string),
  );

  if (!profile.peran || !peranDikenal) {
    return (
      <section aria-label="Akses ditolak" className={PAGE_CLASS}>
        <ErrorState
          judul="Akses ditolak"
          teks="Anda tidak memiliki akses untuk melihat dokumen pengiriman. Hubungi administrator jika akses diperlukan."
        />
      </section>
    );
  }

  let detail: PengirimanDetail | null = null;
  try {
    detail = await getPengirimanDetail(idOrNomor);
  } catch {
    return (
      <section aria-label="Detail pengiriman" className={PAGE_CLASS}>
        <ErrorState
          judul="Gagal memuat pengiriman"
          teks="Dokumen pengiriman belum dapat ditampilkan. Coba muat ulang halaman."
        />
      </section>
    );
  }

  if (!detail) {
    notFound();
  }

  const canAct = cekIzin(profile.peran, "buat_pengiriman");

  return (
    <section
      aria-label={`Detail Pengiriman ${detail.nomor}`}
      className={PAGE_CLASS}
    >
      <PageHeader
        breadcrumb={[
          "Siklus Pendapatan",
          "Pengiriman & Surat Jalan",
          detail.nomor,
        ]}
        description={
          <span className="grid gap-[var(--space-2)]">
            <span>
              <StatusBadge
                status={detail.status}
                statuses={STATUS_PENGIRIMAN_OPTIONS}
              />
            </span>
            <span>
              Pesanan Asal:{" "}
              <Link href={`/pendapatan/pesanan/${detail.pesananId}`}>
                {detail.pesananNomor}
              </Link>{" "}
              · Dibuat pada {formatWaktu(detail.createdAt)}
            </span>
          </span>
        }
        title={detail.nomor}
      />

      <div className={STATS_CLASS}>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Pelanggan</p>
          <p className={STAT_VALUE_CLASS}>{detail.pelangganNama}</p>
          <p className={HINT_CLASS}>{detail.pelangganKode}</p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Tanggal Pengiriman</p>
          <p className={STAT_KPI_CLASS}>
            {formatTanggal(detail.tanggalPengiriman)}
          </p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Pesanan Penjualan</p>
          <p className={STAT_VALUE_CLASS}>{detail.pesananNomor}</p>
        </div>
        <div className={STAT_CARD_CLASS}>
          <p className={STAT_LABEL_CLASS}>Bukti Terima</p>
          <p className={STAT_VALUE_CLASS}>
            {detail.namaPenerima
              ? `${detail.namaPenerima} (${formatTanggal(detail.tanggalTerima)})`
              : "Belum diterima"}
          </p>
        </div>
      </div>

      <div className={GRID_12_CLASS}>
        <div className={SPAN_8_CLASS}>
          {detail.status === "DIBATALKAN" && detail.alasanBatal ? (
            <Notice
              className="mb-[var(--space-4)]"
              title="Dibatalkan"
              tone="error"
            >
              <span className={BODY_CLASS}>{detail.alasanBatal}</span>
            </Notice>
          ) : null}

          {detail.status === "DITERIMA" ? (
            <Notice
              className="mb-[var(--space-4)]"
              title="Diterima Pelanggan"
              tone="success"
            >
              <span className={BODY_CLASS}>
                Diterima oleh {detail.namaPenerima} pada{" "}
                {formatTanggal(detail.tanggalTerima)}.
              </span>
            </Notice>
          ) : null}

          <div className={PANEL_CLASS}>
            <PanelHeader
              id="rincian-barang-pengiriman"
              meta={
                detail.keterangan
                  ? `Catatan: ${detail.keterangan}`
                  : `${detail.items.length} baris barang`
              }
              title="Rincian Barang Surat Jalan"
            />

            {detail.items.length === 0 ? (
              <EmptyState
                judul="Belum ada barang"
                teks="Surat jalan ini belum memiliki rincian barang."
                variant="compact"
              />
            ) : (
              <div className={TABLE_VIEWPORT_CLASS}>
                <table className={TABLE_CLASS}>
                  <thead>
                    <tr>
                      <th className={TABLE_HEAD_CLASS} scope="col">
                        Produk
                      </th>
                      <th className={TABLE_HEAD_CLASS} scope="col">
                        Gudang Asal
                      </th>
                      <th
                        className={`${TABLE_HEAD_CLASS} ${RIGHT_CLASS}`}
                        scope="col"
                      >
                        Qty Kirim
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((item) => (
                      <tr key={item.id}>
                        <td className={TABLE_CELL_CLASS}>
                          <span className="font-medium">{item.produkNama}</span>
                          <span className="block text-[color:var(--text-muted)] text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]">
                            {item.produkKode} · {item.satuanKode}
                          </span>
                        </td>
                        <td className={TABLE_CELL_CLASS}>
                          {item.gudangNama} ({item.gudangKode})
                        </td>
                        <td
                          className={`${TABLE_CELL_CLASS} ${RIGHT_CLASS} ${NUMERIC_CLASS}`}
                        >
                          {formatAngka(item.qty)} {item.satuanKode}
                        </td>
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
              id="riwayat-status-pengiriman"
              meta="Jejak audit dokumen (terbaru dulu)"
              title="Riwayat Status"
            />

            {detail.riwayat.length === 0 ? (
              <EmptyState
                judul="Belum ada catatan riwayat"
                teks="Perubahan status akan ditampilkan di sini."
                variant="compact"
              />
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
          </div>
        </div>
      </div>

      <PengirimanActions
        canAct={canAct}
        nomor={detail.nomor}
        pengirimanId={detail.id}
        status={detail.status}
      />
    </section>
  );
}
