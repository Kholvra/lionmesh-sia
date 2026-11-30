import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { MetricCard } from "@/components/ui/metric-card";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import {
  getDataDashboard,
  type KartuSiklus,
  type SiklusDashboard,
} from "@/core/dashboard";
import { requireSesi } from "@/lib/auth/server";
import { AntreanTable } from "./dashboard/antrean-table";
import { formatWaktu } from "./dashboard/format";
import styles from "./dashboard/dashboard.module.css";
import { PeriodeSekarang } from "./dashboard/periode-sekarang";
import { RefreshButton } from "./dashboard/refresh-button";

export const instant = false;

const KETERANGAN_SIKLUS: Record<SiklusDashboard, string> = {
  Pendapatan: "Pesanan, pengiriman, faktur, dan piutang.",
  Pengeluaran: "Permintaan, purchase order, penerimaan, dan utang.",
  Produksi: "Perintah produksi, bahan, hasil, dan kualitas.",
  Penggajian: "Presensi, payroll, dan pembayaran gaji.",
};

const TAUTAN_SIKLUS: Partial<Record<SiklusDashboard, string>> = {
  Pendapatan: "/pendapatan/pesanan",
  Pengeluaran: "/pengeluaran/permintaan",
  Produksi: "/produksi",
  Penggajian: "/penggajian/karyawan",
};

function KartuRingkasan({ kartu }: { kartu: KartuSiklus }) {
  const target = TAUTAN_SIKLUS[kartu.siklus];
  const bisaDibuka = target !== undefined && kartu.status !== "gagal";
  const belumTersedia = kartu.status === "belum-tersedia";
  const gagal = kartu.status === "gagal";
  const kosong = kartu.status === "tersedia" && kartu.jumlah === 0;
  const penjelasan = KETERANGAN_SIKLUS[kartu.siklus];

  const hint = gagal
    ? "Sumber siklus ini tidak dapat dibaca. Gunakan Coba lagi di atas."
    : belumTersedia
      ? "Ringkasan dokumen untuk siklus ini belum tersedia."
      : kosong
        ? "Tidak ada dokumen menunggu tindakan."
        : "dokumen menunggu tindakan";

  const card = (
    <MetricCard
      className={[
        bisaDibuka ? "" : styles.cardPlain,
      ]
        .filter(Boolean)
        .join(" ")}
      footnote={penjelasan}
      hint={hint}
      hintTone={kosong ? "info" : "default"}
      label={`Siklus ${kartu.siklus}`}
      status={kartu.status}
      value={kartu.jumlah}
      variant="dashboard"
    />
  );

  return bisaDibuka && target ? (
    <Link
      className="focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-solid focus-visible:outline-offset-[var(--focus-ring-offset)] block rounded-[var(--radius-lg)] text-inherit no-underline"
      href={target}
    >
      {card}
    </Link>
  ) : (
    card
  );
}

export default async function DashboardPage() {
  await connection();
  const { profile } = await requireSesi();
  const data = await getDataDashboard({
    id: profile.id,
    peran: profile.peran,
  });
  const waktuGagal = data.error ? formatWaktu(new Date().toISOString()) : null;

  return (
    <section aria-label="Dashboard umum" className="flex flex-col gap-[var(--space-8)]">
      <PageHeader
        actions={
          <p className="m-0 flex-none whitespace-nowrap text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-muted)]">
            Periode{" "}
            <Suspense fallback={<span>…</span>}>
              <PeriodeSekarang />
            </Suspense>
          </p>
        }
        description="Ringkasan lintas siklus dan dokumen yang menunggu tindakan Anda."
        title="Dashboard umum"
      />

      {data.error ? (
        <Notice
          title="Sebagian ringkasan tidak tersedia"
          tone="danger"
        >
          <p className="mt-[var(--space-1)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)]">
            {data.error}
          </p>
          <p className="m-0 text-[length:var(--font-size-caption)] leading-[var(--line-height-caption)]">
            Sumber: layanan dokumen · Waktu: {waktuGagal}
          </p>
          <RefreshButton label="Coba lagi" />
        </Notice>
      ) : null}

      <section aria-label="Ringkasan siklus" className="flex flex-col gap-[var(--space-4)]">
        <PageHeader
          description="Hanya dokumen yang boleh Anda lihat dan tindaklanjuti yang dihitung."
          title="Ringkasan siklus"
          variant="section"
        />

        <div className={`${styles.cards} grid grid-cols-2 gap-[var(--space-6)]`}>
          {data.ringkasan.kartu.map((kartu) => (
            <KartuRingkasan kartu={kartu} key={kartu.siklus} />
          ))}
        </div>
      </section>

      <section aria-label="Menunggu tindakan saya" className="flex flex-col gap-[var(--space-4)]">
        <PageHeader
          description="Diurutkan dari dokumen yang paling lama menunggu."
          title="Menunggu tindakan saya"
          variant="section"
        />

        {data.ringkasan.tanpaSiklus > 0 ? (
          <Notice
            className="m-0 rounded-[var(--radius-md)] bg-[var(--status-warning-bg)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--status-warning-text)]"
            tone="warning"
          >
            {data.ringkasan.tanpaSiklus} dokumen menunggu belum dapat dipetakan
            ke siklus. Hubungi administrator sistem.
          </Notice>
        ) : null}

        <AntreanTable
          degradedMessage={data.error ? "Antrean tidak dapat dimuat" : undefined}
          rows={data.ringkasan.antrean}
        />
      </section>

    </section>
  );
}
