import type { Metadata } from "next";
import { forbidden, notFound } from "next/navigation";

import { getPemeriksaanTutupPeriode, parsePeriode } from "@/core/ledger";
import { cekIzin } from "@/lib/auth/permissions";
import { requireSesi } from "@/lib/auth/server";
import { firstParam } from "@/lib/first-param";
import { createClient } from "@/lib/supabase/server";
import { Notice } from "@/components/ui/alert/notice";
import { RefreshButton } from "@/app/(app)/dashboard/refresh-button";

import { FormTutupPeriode } from "../../components/form-tutup-periode";
import { KartuPemeriksaanPeriode } from "../../components/kartu-pemeriksaan-periode";
import { PeriodeShell } from "../../components/periode-shell";

const REASON_INTRO_CLASS = "mt-[var(--space-3)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--text-secondary)]";
const REASON_LIST_CLASS = "mt-[var(--space-3)] pl-[var(--space-5)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] text-[color:var(--status-danger-text)]";

export const instant = false;

export const metadata: Metadata = {
  title: "Tutup periode — Lionmesh SIA",
};

interface PageProps {
  params: Promise<{ periode: string }>;
}

export default async function TutupPeriodePage({ params }: PageProps) {
  const { profile } = await requireSesi();
  if (!cekIzin(profile.peran, "tutup_periode")) {
    forbidden();
  }

  const kunci = firstParam((await params).periode);
  const periode = parsePeriode(kunci);
  if (!periode.ok) notFound();

  const supabase = await createClient();
  const hasil = await getPemeriksaanTutupPeriode(supabase, periode.data);

  if (!hasil.ok) {
    return (
      <PeriodeShell
        deskripsi="Periksa prasyarat sebelum mengunci jurnal periode ini."
        judul={`Tutup periode ${periode.data.label}`}
        profil={profile}
      >
        <Notice tone="danger" variant="bordered">{hasil.message}</Notice>
      </PeriodeShell>
    );
  }

  const data = hasil.data;

  return (
    <PeriodeShell
      deskripsi="Periksa prasyarat sebelum mengunci jurnal periode ini. Setelah ditutup, periode tidak bisa dibuka kembali."
      judul={`Tutup periode ${data.periode.label}`}
      profil={profile}
    >
      <KartuPemeriksaanPeriode data={data} />

      <Notice title="Tidak bisa dibuka kembali" tone="warning" variant="bordered">
        Koreksi setelah ditutup dibuat sebagai jurnal pembalik di periode
        berjalan. Jurnal penutup ke 302 Laba ditahan hanya dibuat saat tutup
        buku tahunan.
      </Notice>


      {!data.bisaDitutup ? (
        <>
          <p className={REASON_INTRO_CLASS} id="alasan-tutup" aria-describedby="daftar-alasan-tutup">
            Tutup periode {data.periode.label} diblokir. Selesaikan prasyarat
            berikut, lalu muat ulang halaman sebelum mencoba lagi.
          </p>
          <ul className={REASON_LIST_CLASS} id="daftar-alasan-tutup">
            {data.alasan.map((alasan) => (
              <li key={alasan}>{alasan}</li>
            ))}
          </ul>
          <RefreshButton label="Muat ulang" />
        </>
      ) : null}

      <FormTutupPeriode
        bisaDitutup={data.bisaDitutup}
        periode={data.periode.kunci}
      />
    </PeriodeShell>
  );
}
