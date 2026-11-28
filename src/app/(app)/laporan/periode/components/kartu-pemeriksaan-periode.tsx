import type { ReactNode } from "react";

import { PanelHeader } from "@/components/ui/panel-header";
import { StatusBadge } from "@/components/ui/status-badge";
import type { PemeriksaanTutupPeriode } from "@/core/ledger";
import { formatRupiah } from "@/lib/format/money";

import { STATUS_PERIODE } from "../constants";
import styles from "../periode.module.css";

/** One presentational result value shared by the period and year-end checks. */
export function HasilPemeriksaan({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "baik" | "buruk" | "netral";
}) {
  const className =
    tone === "baik"
      ? styles.valueSuccess
      : tone === "buruk"
        ? styles.valueDanger
        : undefined;

  return <span className={className}>{children}</span>;
}

/** Balance-sheet result copy used by both closing-check cards. */
export function teksHasilNeraca(neraca: {
  seimbang: boolean;
  totalDebitCents: string;
  selisihCents: string;
}) {
  return neraca.seimbang
    ? `Seimbang · ${formatRupiah(neraca.totalDebitCents)}`
    : `Tidak seimbang · selisih ${formatRupiah(neraca.selisihCents)}`;
}

/** Count-based result copy; "nol" names the passing case. */
export function teksHasilJumlah(
  jumlah: number,
  nol: string,
  lebih: (jumlah: number) => string,
) {
  return jumlah === 0 ? nol : lebih(jumlah);
}

export function KartuPemeriksaanPeriode({
  data,
}: {
  data: PemeriksaanTutupPeriode;
}) {
  const sebelumnya = data.periodeSebelumnya;

  return (
    <section className={styles.panel} aria-labelledby="pemeriksaan-title">
      <PanelHeader id="pemeriksaan-title" title="Pemeriksaan" />

      <dl className={styles.pemeriksaanGrid}>
        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Periode sebelumnya</dt>
          <dd className={styles.pemeriksaanValue}>
            {sebelumnya ? (
              <>
                <HasilPemeriksaan tone="netral">
                  {sebelumnya.label}
                </HasilPemeriksaan>
                <StatusBadge
                  status={sebelumnya.status}
                  statuses={STATUS_PERIODE}
                />
              </>
            ) : (
              <HasilPemeriksaan tone="baik">Belum ada</HasilPemeriksaan>
            )}
          </dd>
        </div>

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Neraca saldo</dt>
          <dd className={styles.pemeriksaanValue}>
            <HasilPemeriksaan tone={data.neraca.seimbang ? "baik" : "buruk"}>
              {teksHasilNeraca(data.neraca)}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>
            Dokumen setengah posting
          </dt>
          <dd className={styles.pemeriksaanValue}>
            <HasilPemeriksaan
              tone={data.setengahPosting === 0 ? "baik" : "buruk"}
            >
              {teksHasilJumlah(
                data.setengahPosting,
                "Tidak ada",
                (jumlah) => `${jumlah} dokumen`,
              )}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className={styles.pemeriksaanItem}>
          <dt className={styles.pemeriksaanLabel}>Laporan periode ini</dt>
          <dd className={styles.pemeriksaanValue}>Tetap sama setelah ditutup</dd>
        </div>
      </dl>
    </section>
  );
}
