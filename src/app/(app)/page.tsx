import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { MetricCard } from "@/components/ui/metric-card";
import { Notice } from "@/components/ui-adopt/alert/notice";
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
  // First implemented screen per built cycle; Pendapatan has no route yet.
  Pengeluaran: "/pengeluaran/permintaan",
  Produksi: "/produksi",
  Penggajian: "/penggajian/karyawan",
};

function KartuRingkasan({ kartu }: { kartu: KartuSiklus }) {
  const target = TAUTAN_SIKLUS[kartu.siklus];
  const bisaDibuka = kartu.status === "tersedia" && target !== undefined;
  const belumTersedia =
    kartu.status === "belum-tersedia" || (kartu.status === "tersedia" && !bisaDibuka);
  const gagal = kartu.status === "gagal";
  const kosong = kartu.status === "tersedia" && kartu.jumlah === 0;
  const penjelasan = KETERANGAN_SIKLUS[kartu.siklus];

  const hint = gagal
    ? "Sumber siklus ini tidak dapat dibaca. Gunakan Coba lagi di atas."
    : belumTersedia
      ? `Belum dibangun; akan berisi: ${penjelasan}`
      : kosong
        ? "Belum ada dokumen menunggu tindakan. Buat dokumen pertama di siklus ini."
        : "dokumen menunggu tindakan";

  const card = (
    <MetricCard
      className={[
        kosong ? styles.cardEmpty : "",
        bisaDibuka ? "" : styles.cardPlain,
      ]
        .filter(Boolean)
        .join(" ")}
      footnote={
        belumTersedia
          ? "Tautan siklus akan muncul saat halaman tersedia."
          : penjelasan
      }
      hint={hint}
      hintTone={kosong ? "info" : "default"}
      label={`Siklus ${kartu.siklus}`}
      status={belumTersedia ? "belum-tersedia" : kartu.status}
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

const LANGKAH_KETERKAITAN = [
  {
    nomor: "1",
    judul: "Pendapatan",
    isi: "Pesanan pelanggan menjadi pengiriman dan faktur; piutang menunggu pembayaran.",
  },
  {
    nomor: "2",
    judul: "Produksi",
    isi: "Perintah produksi memakai bahan; hasil produksi menambah stok barang jadi.",
  },
  {
    nomor: "3",
    judul: "Pengeluaran",
    isi: "Pembelian bahan dan jasa menutup kebutuhan produksi serta biaya operasional.",
  },
] as const;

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
        breadcrumb={[{ href: "/", label: "Dashboard" }]}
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

      <section aria-label="Keterkaitan antar siklus" className="flex flex-col gap-[var(--space-4)]">
        <PageHeader
          description="Alur kerja yang menyambungkan keempat siklus."
          title="Keterkaitan antar siklus"
          variant="section"
        />

        <ol className={`${styles.flow} grid gap-[var(--space-3)] m-0 p-0 list-none`}>
          {LANGKAH_KETERKAITAN.map((langkah) => (
            <li
              className="flex gap-[var(--space-3)] rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-4)]"
              key={langkah.nomor}
            >
              <span
                aria-hidden="true"
                className="inline-flex size-[var(--space-8)] flex-none items-center justify-center rounded-[var(--radius-full)] bg-[var(--brand-50)] text-[length:var(--font-size-body)] font-bold text-[color:var(--brand-600)]"
              >
                {langkah.nomor}
              </span>
              <div>
                <h3 className="m-0 text-[color:var(--text-primary)] text-[length:var(--font-size-body)] font-semibold leading-[var(--line-height-body)]">{langkah.judul}</h3>
                <p className="mt-[var(--space-1)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]">
                  {langkah.isi}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="m-0 text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-muted)]">
          Angka keterkaitan belum ditampilkan karena sumber transaksi siklus
          belum tersedia.
        </p>
      </section>
    </section>
  );
}
