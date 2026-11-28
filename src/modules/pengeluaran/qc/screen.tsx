import Link from "next/link";

import {
  NoPermissionState,
  Notice,
  StatusBadge,
} from "@/components/ui";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { labelAktor } from "@/modules/pengeluaran/invoice/actor";
import {
  formatQty,
  formatTanggal,
  formatTanggalSingkat,
  labelAksi,
  STATUS_QC,
} from "./format";
import common from "../permintaan/permintaan.module.css";
import { LokasiForm } from "./components/lokasi-form";
import { QcDaftarTable } from "./components/qc-daftar-table";
import { QcForm } from "./components/qc-form";
import { QcHasilTable } from "./components/qc-hasil-table";
import { PATH_QC } from "./constants";
import { getQcPageData } from "./queries";
import styles from "./qc.module.css";

type Props = {
  profile: Profile;
  penerimaanId?: string;
};

export async function QcScreen({ penerimaanId, profile }: Props) {
  const canQc = cekIzin(profile.peran, "catat_qc_bahan");
  const canGudang = cekIzin(profile.peran, "catat_pengeluaran_retur");
  const data = await getQcPageData(profile.peran, penerimaanId);
  const terpilih = data.terpilih;

  const produkById = new Map(data.produk.map((item) => [item.id, item]));
  const namaProduk = (id: string): string => produkById.get(id)?.nama ?? id;
  const aksesDitolak = data.error?.includes("tidak memiliki akses") ?? false;

  const isi = aksesDitolak ? (
    <NoPermissionState
      requiredRole="QC, Gudang, Purchasing, Accounting, atau Manajemen"
    />
  ) : (
    <>
      <section className={common.listPanel} aria-labelledby="daftar-qc">
        <div className={common.panelCard}>
          <div className={common.panelHeader}>
            <div>
              <h2 className={common.panelTitle} id="daftar-qc">
                Penerimaan
              </h2>
              <p className={common.panelMeta}>
                {data.daftar.length} dokumen · Aktor: {labelAktor(profile.peran)}
              </p>
            </div>
          </div>

          {data.error ? <Notice tone="error">{data.error}</Notice> : null}

          <QcDaftarTable rows={data.daftar} />
        </div>
      </section>

      <section className={common.panel} aria-label="Detail QC">
        <div className={common.panelCard}>
          {terpilih ? (
            <>
              <header className={common.detailHeader}>
                <div>
                  <h2 className={common.detailNumber}>{terpilih.header.nomor}</h2>
                  <p className={common.detailSubtitle}>
                    {terpilih.header.poNomor ?? "PO"} ·{" "}
                    {formatTanggalSingkat(terpilih.header.tanggal)} ·{" "}
                    {terpilih.header.gudangNama}
                  </p>
                </div>
                <StatusBadge status={terpilih.header.status} statuses={STATUS_QC} />
              </header>

              {terpilih.header.status === "DITERIMA" && canQc ? (
                <QcForm
                  baris={terpilih.items.map((item) => ({
                    id: item.id,
                    label: namaProduk(item.produkId),
                    qtyDiterima: item.qtyDiterima,
                  }))}
                  penerimaanId={terpilih.header.dokumenId}
                  versi={terpilih.header.versi}
                />
              ) : (
                <>
                  <QcHasilTable
                    rows={terpilih.items.map((item) => {
                      const gagal =
                        item.qtyLulus === null
                          ? null
                          : Number(item.qtyDiterima) - Number(item.qtyLulus);
                      return {
                        id: item.id,
                        barang: namaProduk(item.produkId),
                        diterima: formatQty(item.qtyDiterima),
                        lulus:
                          item.qtyLulus === null ? "—" : formatQty(item.qtyLulus),
                        gagal: gagal === null ? "—" : formatQty(String(gagal)),
                        gagalTersedia: formatQty(item.qtyGagalTersedia),
                      };
                    })}
                  />

                  {terpilih.header.status === "DITERIMA" && !canQc ? (
                    <p className={common.emptyState}>
                      Hanya QC yang dapat mencatat hasil pemeriksaan.
                    </p>
                  ) : null}
                </>
              )}

              {terpilih.items.some(
                (item) =>
                  item.qtyLulus !== null &&
                  Number(item.qtyDiterima) - Number(item.qtyLulus) > 0,
              ) && canGudang ? (
                <section aria-labelledby="lokasi-pemisahan" className={styles.section}>
                  <h3 className={common.panelTitle} id="lokasi-pemisahan">
                    Pemisahan barang gagal
                  </h3>
                  <p className={common.panelMeta}>
                    Dicatat Gudang sebagai teks; tidak membuat mutasi stok.
                  </p>
                  {terpilih.items
                    .filter(
                      (item) =>
                        item.qtyLulus !== null &&
                        Number(item.qtyDiterima) - Number(item.qtyLulus) > 0,
                    )
                    .map((item) => (
                      <LokasiForm
                        key={item.id}
                        label={namaProduk(item.produkId)}
                        lokasi={item.lokasiPemisahan}
                        penerimaanItemId={item.id}
                        qtyGagal={String(
                          Number(item.qtyDiterima) - Number(item.qtyLulus),
                        )}
                      />
                    ))}
                </section>
              ) : null}

              <hr className={common.sectionDivider} />

              <section aria-labelledby="riwayat-qc">
                <h3 className={common.panelTitle} id="riwayat-qc">
                  Riwayat status
                </h3>
                {terpilih.riwayat.length === 0 ? (
                  <p className={common.emptyState}>Belum ada riwayat.</p>
                ) : (
                  <ol className={common.historyList}>
                    {terpilih.riwayat.map((item) => (
                      <li className={common.historyItem} key={item.id}>
                        <span className={common.historyAction}>
                          {labelAksi(item.aksi)} · {item.status_asal ?? "—"} →{" "}
                          {item.status_tujuan}
                        </span>
                        <span className={common.historyMeta}>
                          {formatTanggal(item.created_at)}
                          {item.alasan ? ` · ${item.alasan}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          ) : penerimaanId ? (
            <div>
              <h2 className={common.panelTitle}>Penerimaan tidak ditemukan</h2>
              <Link className={common.secondaryButton} href={PATH_QC}>
                Kembali ke daftar
              </Link>
            </div>
          ) : (
            <p className={common.emptyState}>
              Pilih penerimaan untuk mencatat hasil QC.
            </p>
          )}
        </div>
      </section>
    </>
  );

  return (
    <section aria-label="QC bahan" className={common.page}>
      <header className={common.header}>
        <div>
          <p className={common.breadcrumb}>Siklus Pengeluaran / QC Bahan</p>
          <h1 className={common.title}>QC bahan</h1>
          <p className={common.description}>
            Catat qty lulus dan gagal per baris penerimaan. Qty lulus masuk stok dan
            jurnal dalam satu transaksi; qty gagal dipisahkan dan bisa diretur.
          </p>
        </div>
      </header>

      <div className={common.layout}>{isi}</div>
    </section>
  );
}
