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

import type { Profile } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { LaporanFilter, type SelectFilter } from "../components/laporan-filter";
import { LaporanShell } from "../components/laporan-shell";
import { LaporanError } from "../components/report-table";
import type { LaporanSlug } from "../daftar-laporan";
import type { LaporanParams } from "../screen";

/** Shared account-cell copy: number and name separated by the report dot. */
export const labelAkun = (nomor: string, nama: string) => `${nomor} · ${nama}`;

/** A raw UUID is never a document number a reader can use. */
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Shared journal-source copy: source type and its document number. Legacy
 * payroll journals stored the transfer batch id as the source number, so a
 * UUID is hidden instead of printed as if it were a document.
 */
export const labelSumber = (tipe: string, nomor: string) =>
  POLA_UUID.test(nomor) ? tipe : `${tipe} · ${nomor}`;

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
  const frame = (isi: ReactNode) => (
    <LaporanShell profil={profile} slug={slug}>
      {isi}
    </LaporanShell>
  );

  if (!opsi.ok) {
    return frame(<LaporanError teks={opsi.message} />);
  }

  const periodeDefault = opsi.data[0] ?? periodeSekarang();
  const periode =
    params.periode === undefined || params.periode === ""
      ? { ok: true as const, data: periodeDefault }
      : parsePeriode(params.periode);
  if (!periode.ok) {
    return frame(
      <>
        <LaporanFilter
          action={action}
          periodeOptions={opsi.data}
          periodeValue={periodeDefault.kunci}
          selects={selects}
        />
        <LaporanError teks={periode.message} />
      </>,
    );
  }

  return frame(
    await body({
      opsi: opsi.data,
      periode: periode.data,
      supabase,
    }),
  );
}
