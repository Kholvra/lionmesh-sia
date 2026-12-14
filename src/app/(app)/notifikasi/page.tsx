import type { Metadata } from "next";

import { PageHeader } from "@/components/ui/page-header";
import { requireSesi } from "@/lib/auth/server";

import { DaftarNotifikasi } from "./components/daftar-notifikasi";
import { muatHalamanNotifikasi } from "./data";

export const instant = false;

export const metadata: Metadata = {
  title: "Notifikasi",
};

export default async function NotifikasiPage() {
  const { user } = await requireSesi();
  const data = await muatHalamanNotifikasi(user.id);

  return (
    <section aria-label="Notifikasi" className="w-full">
      <PageHeader
        description="Kejadian yang menunggu tindakan Anda. Setiap pengiriman email punya status yang bisa diperiksa di daftar ini."
        title="Notifikasi"
      />

      <section className="p-[var(--space-5)] border-[length:var(--border-width-default)] border-solid border-[var(--border-subtle)] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]" aria-label="Daftar notifikasi">
        <DaftarNotifikasi
          errorMessage={data.error ?? undefined}
          rows={data.daftar}
        />
      </section>
    </section>
  );
}
