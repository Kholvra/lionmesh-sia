import Link from "next/link";
import { Table, TableCard } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/modules/pendapatan/shared/status-badge";
import { cekIzin } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { AGING_BUCKETS, PATH_FAKTUR } from "./constants";
import { formatRupiah, formatTanggal } from "./format";
import styles from "./faktur.module.css";
import { getDaftarPiutang } from "./queries";
import { STATUS_FAKTUR_OPTIONS } from "./types";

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
  // AC-13: Penjualan tidak melihat piutang; hanya Accounting & Manajemen
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");

  if (!canViewPiutang) {
    return (
      <section aria-label="Daftar piutang" className={styles.page}>
        <section className={styles.panelCard} aria-labelledby="akses-ditolak">
          <h1 className={styles.title} id="akses-ditolak">
            Akses Ditolak
          </h1>
          <p className={styles.emptyState}>
            Peran Anda tidak berwenang melihat daftar piutang dan umur faktur.
          </p>
        </section>
      </section>
    );
  }

  const data = await getDaftarPiutang(tanggal, cari);

  return (
    <section aria-label="Daftar piutang dan umur" className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.breadcrumb}>
            Siklus Pendapatan / Faktur Penjualan / Piutang & Aging
          </p>
          <h1 className={styles.title}>Daftar Piutang & Umur Faktur</h1>
          <p className={styles.description}>
            Posisi piutang usaha per tanggal laporan {formatTanggal(data.tanggalLaporan)}{" "}
            dengan pengelompokan bucket umur jatuh tempo.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link className={styles.secondaryButton} href={PATH_FAKTUR}>
            ← Daftar Faktur
          </Link>
        </div>
      </header>

      <div className={styles.panelCard} style={{ marginBottom: "var(--space-6)" }}>
        <form className={styles.filterBar} method="GET">
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="tanggal">
              Tanggal Laporan
            </label>
            <input
              className={styles.inputControl}
              defaultValue={tanggal}
              id="tanggal"
              name="tanggal"
              type="date"
            />
          </div>
          <div className={`${styles.fieldGroup} ${styles.searchGrow}`}>
            <label className={styles.fieldLabel} htmlFor="q">
              Cari Pelanggan / Nomor Faktur
            </label>
            <input
              className={styles.inputControl}
              defaultValue={cari ?? ""}
              id="q"
              name="q"
              placeholder="Nama pelanggan atau nomor faktur..."
              type="search"
            />
          </div>
          <div style={{ alignSelf: "flex-end" }}>
            <Button type="submit">Terapkan</Button>
          </div>
        </form>
      </div>

      {/* Aging Buckets Summary */}
      <div className={styles.panelCard} style={{ marginBottom: "var(--space-6)" }}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Ringkasan Umur Piutang (Aging)</h2>
            <p className={styles.panelSubtitle}>
              Total Piutang Aktif: {formatRupiah(data.totalPiutang)}
            </p>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: "var(--space-4)",
          }}
        >
          {AGING_BUCKETS.map((b) => (
            <div
              key={b.key}
              style={{
                padding: "var(--space-3)",
                border: "var(--border-width-default) solid var(--border-subtle)",
                borderRadius: "var(--radius-md)",
              }}
            >
              <p className={styles.statLabel}>{b.label}</p>
              <p className={`${styles.statValue} ${styles.numeric}`}>
                {formatRupiah(data.totalsByBucket[b.key])}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.panelCard}>
        <TableCard.Root className="rounded-none bg-transparent shadow-none ring-0" size="sm">
          <Table aria-label="Daftar piutang dan umur faktur" size="sm">
            <Table.Header>
              <Table.Head id="nomor" label="No. Faktur" />
              <Table.Head id="pelanggan" label="Pelanggan" />
              <Table.Head id="tanggalFaktur" label="Tanggal Faktur" />
              <Table.Head id="jatuhTempo" label="Jatuh Tempo" />
              <Table.Head align="right" id="umurHari" label="Umur (Hari)" />
              <Table.Head id="bucket" label="Bucket Umur" />
              <Table.Head align="right" id="sisaPiutang" label="Sisa Piutang" />
              <Table.Head id="status" label="Status" />
            </Table.Header>
            <Table.Body>
              {data.rows.length === 0 ? (
                <Table.Row>
                  <Table.Cell colSpan={8}>
                    <p className={styles.emptyState}>
                      Tidak ada piutang terbuka per tanggal ini.
                    </p>
                  </Table.Cell>
                </Table.Row>
              ) : (
                data.rows.map((r) => (
                  <Table.Row id={r.id} key={r.id}>
                    <Table.Cell className="font-semibold">
                      <Link href={`${PATH_FAKTUR}/${encodeURIComponent(r.nomor)}`}>
                        {r.nomor}
                      </Link>
                    </Table.Cell>
                    <Table.Cell>{r.pelangganNama}</Table.Cell>
                    <Table.Cell>{formatTanggal(r.tanggalFaktur)}</Table.Cell>
                    <Table.Cell>{formatTanggal(r.jatuhTempo)}</Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {r.umurHari > 0 ? `+${r.umurHari}` : r.umurHari}
                    </Table.Cell>
                    <Table.Cell>{r.bucketLabel}</Table.Cell>
                    <Table.Cell align="right" className="tabular-nums">
                      {formatRupiah(r.sisaPiutang)}
                    </Table.Cell>
                    <Table.Cell>
                      <StatusBadge
                        status={r.status}
                        statuses={STATUS_FAKTUR_OPTIONS}
                      />
                    </Table.Cell>
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
        </TableCard.Root>
      </div>
    </section>
  );
}
