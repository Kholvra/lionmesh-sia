import type { SupabaseClient } from "@supabase/supabase-js";

import {
  labelPemicu as labelPemicuInti,
  labelSumberTampil,
  listPeriodeAkuntansi,
  parsePeriode,
  periodeSekarang,
  type PeriodeLaporan,
} from "@/core/ledger";
import type { Result } from "@/lib/result";
import { formatRpLedger, formatRupiah } from "@/lib/format/money";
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

const JURNAL_PENDAPATAN = new Set(["FAKTUR", "PENGIRIMAN", "PENERIMAAN", "RETUR"]);
const JURNAL_PENGELUARAN = new Set([
  "INVOICE_PEMASOK",
  "PEMBAYARAN_PEMASOK",
  "PENERIMAAN_BARANG",
  "RETUR_PEMASOK",
]);
const JURNAL_PENGGAJIAN = new Set(["PAYROLL_GAJI", "PEMBAYARAN_GAJI"]);

/**
 * Drill-down target for one journal line. Only cycles with a journal detail
 * route are linked; production and opening-balance rows stay text.
 */
export function hrefJurnal(jurnalId: string, sumberTipe: string): string | null {
  if (JURNAL_PENDAPATAN.has(sumberTipe)) return `/pendapatan/jurnal/${jurnalId}`;
  if (JURNAL_PENGELUARAN.has(sumberTipe)) return `/pengeluaran/jurnal/${jurnalId}`;
  if (JURNAL_PENGGAJIAN.has(sumberTipe)) return "/penggajian/jurnal";
  return null;
}

/** Shared journal-trigger copy; the code vocabulary lives in core/ledger. */
export const labelPemicu = (pemicu: string) => labelPemicuInti(pemicu);

/** Shared journal-source copy; the UUID rule lives in core/ledger. */
export const labelSumber = (tipe: string, nomor: string) =>
  labelSumberTampil(tipe, nomor);

/**
 * Report amounts follow the ledger negative convention from DESIGN_TOKENS §13:
 * a credit balance on a debit-normal account prints as `(Rp …)`.
 */
export const rupiahLaporan = (cents: string) => formatRpLedger(cents);

const POLA_CENTS = /^-?\d+$/;

/** A dash keeps the unused debit or credit side empty instead of printing zero. */
export const rupiahMutasi = (cents: string) =>
  POLA_CENTS.test(cents) && BigInt(cents) === BigInt(0)
    ? "—"
    : formatRupiah(cents);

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
