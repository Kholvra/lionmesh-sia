import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { requireSesi } from "@/lib/auth/server";

import { DaftarNotifikasi } from "./components/daftar-notifikasi";
import styles from "./notifikasi.module.css";
import { muatHalamanNotifikasi } from "./data";

const META_CLASS = "m-0 flex-none rounded-[var(--radius-md)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]";

export const instant = false;

export const metadata: Metadata = {
  title: "Notifikasi — Lionmesh SIA",
};

export default async function NotifikasiPage() {
  const { user } = await requireSesi();
  const data = await muatHalamanNotifikasi(user.id);

  return (
    <section aria-label="Notifikasi" className={styles.page}>
      <PageHeader
        actions={
          <p className={META_CLASS}>
            <strong className={`${styles.metaAngka} text-[color:var(--text-primary)] text-[length:var(--font-size-section)]`}>{data.belumDibaca}</strong> belum
            dibaca · {data.daftar.length} notifikasi terbaru
          </p>
        }
        breadcrumb={["Notifikasi"]}
        description="Kejadian yang menunggu tindakan Anda. Setiap pengiriman email punya status yang bisa diperiksa di daftar ini."
        title="Notifikasi"
      />

      <section className={styles.panelCard} aria-label="Daftar notifikasi">
        <DaftarNotifikasi
          errorMessage={data.error ?? undefined}
          rows={data.daftar}
        />
      </section>
    </section>
  );
}
