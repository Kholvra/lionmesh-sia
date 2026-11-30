import type { Metadata } from "next";
import { forbidden } from "next/navigation";

import {
  getPemeriksaanTutupTahun,
  listPeriodeAkuntansiStatus,
  parsePeriode,
  periodeSekarang,
  type PeriodeAkuntansiStatus,
} from "@/core/ledger";
import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { firstParam } from "@/lib/first-param";
import { createClient } from "@/lib/supabase/server";
import {
  ActionStateNotice,
  Notice,
} from "@/components/ui/alert/notice";
import { PanelHeader } from "@/components/ui/panel-header";

import { RUTE } from "../daftar-laporan";
import { susunOpsiPeriode } from "../period-options";
import { DaftarPeriode } from "./components/daftar-periode";
import { RefreshButton } from "@/app/(app)/dashboard/refresh-button";
import { PeriodeShell } from "./components/periode-shell";
import { TahunFilter } from "./components/tahun-filter";
import { TutupTahun } from "./components/tutup-tahun";

const SECTION_CLASS = "mb-[var(--space-6)]";
const YEAR_FILTER_CLASS = "mb-[var(--space-4)]";

export const instant = false;

export const metadata: Metadata = {
  title: "Periode akuntansi — Lionmesh SIA",
};

interface PageProps {
  searchParams: Promise<{
    tahun?: string | string[];
    berhasil?: string | string[];
  }>;
}

export default async function PeriodePage({ searchParams }: PageProps) {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "tutup_periode")) {
    forbidden();
  }

  const supabase = await createClient();
  const query = await searchParams;
  const sekarang = periodeSekarang();

  const rows = await listPeriodeAkuntansiStatus(supabase);
  if (!rows.ok) {
    return (
      <PeriodeShell
        deskripsi="Daftar periode bulanan dan tutup buku tahunan."
        judul="Periode akuntansi"
        profil={profile}
      >
        <Notice tone="danger" variant="bordered">
          {rows.message}
        </Notice>
        <RefreshButton label="Coba lagi" />
      </PeriodeShell>
    );
  }

  const opsi = susunOpsiPeriode(rows.data, sekarang);
  const statusMap = new Map(rows.data.map((row) => [row.kunci, row]));
  const baris: PeriodeAkuntansiStatus[] = opsi.map((periode) => {
    const ada = statusMap.get(periode.kunci);
    return (
      ada ?? {
        ...periode,
        status: "belum_ada",
        dikunciAt: null,
        dikunciOleh: null,
      }
    );
  });

  const tahunParam = firstParam(query.tahun);
  const tahunAngka = Number(tahunParam);
  const tahun =
    Number.isInteger(tahunAngka) &&
    tahunAngka >= 2000 &&
    tahunAngka <= 9999
      ? tahunAngka
      : sekarang.tahun;

  const pemeriksaan = await getPemeriksaanTutupTahun(supabase, tahun);

  const berhasil = firstParam(query.berhasil);
  const periodeBerhasil = berhasil ? parsePeriode(berhasil) : null;
  const statusBerhasil = periodeBerhasil?.ok === true ? statusMap.get(periodeBerhasil.data.kunci) : undefined;
  const pesanSukses =
    statusBerhasil?.dikunciAt != null && periodeBerhasil?.ok === true
      ? `Periode ${periodeBerhasil.data.label} berhasil ditutup.`
      : null;

  const tahunOpsi = [
    ...new Set([sekarang.tahun, tahun, ...rows.data.map((row) => row.tahun)]),
  ].sort((a, b) => b - a);

  return (
    <PeriodeShell
      deskripsi="Daftar periode bulanan dan tutup buku tahunan. Setelah periode dikunci, jurnal baru ke periode itu ditolak; koreksi lewat jurnal pembalik di periode berjalan."
      judul="Periode akuntansi"
      profil={profile}
    >
      <ActionStateNotice
        judulSukses=""
        state={
          pesanSukses ? { status: "success", message: pesanSukses } : null
        }
        variant="banner"
      />

      <section aria-labelledby="daftar-periode-title" className={SECTION_CLASS}>
        <PanelHeader
          id="daftar-periode-title"
          title="Daftar periode"
          meta="12 bulan terakhir dan periode yang sudah tersimpan"
        />
        <DaftarPeriode rows={baris} />
      </section>

      <section aria-labelledby="tutup-tahun-section" className={SECTION_CLASS}>
        <PanelHeader
          id="tutup-tahun-section"
          title="Tutup buku tahunan"
          meta="Operasi tahunan; tidak perlu rute terpisah"
        />
        <div className={YEAR_FILTER_CLASS}>
          <TahunFilter action={RUTE.periode} opsi={tahunOpsi} tahun={tahun} />
        </div>

        {pemeriksaan.ok ? (
          <TutupTahun pemeriksaan={pemeriksaan.data} />
        ) : (
          <Notice tone="danger" variant="bordered">
            {pemeriksaan.message}
          </Notice>
        )}
      </section>
    </PeriodeShell>
  );
}
