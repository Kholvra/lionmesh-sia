import type { SupabaseClient } from "@supabase/supabase-js";

import {
  listPeriodeAkuntansi,
  parsePeriode,
  periodeSekarang,
  type PeriodeLaporan,
} from "@/core/ledger";
import type { Result } from "@/lib/result";
import { susunOpsiPeriode } from "../period-options";
import type { ReactNode } from "react";

import { EmptyState, ErrorState } from "@/components/ui/states";
import type { Profile } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { LaporanFilter, type SelectFilter } from "../components/laporan-filter";
import { LaporanShell } from "../components/laporan-shell";
import type { LaporanSlug } from "../daftar-laporan";

export type LaporanParams = {
  periode?: string | string[];
  akun?: string | string[];
  produk?: string | string[];
  gudang?: string | string[];
};

export const TEKS_PILIH_PERIODE =
  "Laporan keuangan dibuka untuk satu bulan kalender. Pilih periode lalu tekan Tampilkan.";

export function parameterTunggal(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) return value.length === 1 ? value[0] : undefined;
  return value;
}

export async function muatOpsiPeriode(
  supabase: SupabaseClient,
): Promise<Result<PeriodeLaporan[]>> {
  const hasil = await listPeriodeAkuntansi(supabase);
  if (!hasil.ok) return hasil;
  return {
    ok: true,
    data: susunOpsiPeriode(hasil.data, periodeSekarang()),
  };
}

export type ReportFrameContext = {
  supabase: SupabaseClient;
  periode: PeriodeLaporan;
  opsi: readonly PeriodeLaporan[];
  /** Wraps post-load error/loading content in the same shell. */
  frame: (isi: ReactNode, periode?: string) => ReactNode;
};

export type ReportFrameProps = {
  action: string;
  body: (context: ReportFrameContext) => Promise<ReactNode> | ReactNode;
  params: LaporanParams;
  profile: Profile;
  selects?: readonly SelectFilter[];
  slug: LaporanSlug;
};

/**
 * Owns the common report preamble: load period options, parse the selected
 * period, render the filter/empty/error frame, then hand a verified period to
 * the screen body.
 *
 * Note for wave-2: `LaporanShell` still declares a `periode` prop it does not
 * render (laporan-shell.tsx:10). This helper passes it only to keep today's
 * call shape; the shell itself is untouched.
 */
export async function ReportFrame({
  action,
  body,
  params,
  profile,
  selects,
  slug,
}: ReportFrameProps): Promise<ReactNode> {
  const supabase = await createClient();
  const opsi = await muatOpsiPeriode(supabase);
  const frame = (isi: ReactNode, periode?: string) => (
    <LaporanShell periode={periode} profil={profile} slug={slug}>
      {isi}
    </LaporanShell>
  );

  if (!opsi.ok) {
    return frame(
      <ErrorState
        judul="Laporan gagal dimuat"
        teks={opsi.message}
        variant="inline"
      />,
    );
  }

  const periode = parsePeriode(params.periode);
  if (!periode.ok) {
    return frame(
      <>
        <LaporanFilter
          action={action}
          periodeOptions={opsi.data}
          selects={selects}
        />
        <EmptyState
          judul="Pilih periode laporan"
          teks={periode.message ?? TEKS_PILIH_PERIODE}
          variant="compact"
        />
      </>,
    );
  }

  return frame(
    await body({
      frame,
      opsi: opsi.data,
      periode: periode.data,
      supabase,
    }),
  );
}
