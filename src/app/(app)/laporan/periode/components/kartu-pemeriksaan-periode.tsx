import type { ReactNode } from "react";

import { Badge } from "@/components/ui-adopt/badge/badge";
import { PanelHeader } from "@/components/ui/panel-header";
import type { PemeriksaanTutupPeriode } from "@/core/ledger";
import { formatRupiah } from "@/lib/format/money";

import { STATUS_PERIODE } from "../constants";

const PANEL_CLASS = "rounded-[var(--radius-lg)] border-[length:var(--border-width-default)] border-solid border-[color:var(--border-subtle)] bg-[var(--bg-surface)] p-[var(--space-5)] shadow-[var(--shadow-sm)]";
const VALUE_CLASS = "flex flex-wrap items-center gap-[var(--space-2)]";
const SUCCESS_CLASS = "font-semibold text-[color:var(--status-success-text)]";
const DANGER_CLASS = "font-semibold text-[color:var(--status-danger-text)]";

/** One presentational result value shared by the period and year-end checks. */
export function HasilPemeriksaan({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "baik" | "buruk" | "netral";
}) {
  const className =
    tone === "baik"
      ? SUCCESS_CLASS
      : tone === "buruk"
        ? DANGER_CLASS
        : undefined;

  return <span className={className}>{children}</span>;
}

/** Balance-sheet result copy used by both closing-check cards. */
export function teksHasilNeraca(neraca: {
  seimbang: boolean;
  totalDebitCents: string;
  selisihCents: string;
}) {
  return neraca.seimbang
    ? `Seimbang · ${formatRupiah(neraca.totalDebitCents)}`
    : `Tidak seimbang · selisih ${formatRupiah(neraca.selisihCents)}`;
}

/** Count-based result copy; "nol" names the passing case. */
export function teksHasilJumlah(
  jumlah: number,
  nol: string,
  lebih: (jumlah: number) => string,
) {
  return jumlah === 0 ? nol : lebih(jumlah);
}

export function KartuPemeriksaanPeriode({
  data,
}: {
  data: PemeriksaanTutupPeriode;
}) {
  const sebelumnya = data.periodeSebelumnya;
  const status = sebelumnya
    ? STATUS_PERIODE.find((item) => item.value === sebelumnya.status)
    : undefined;

  return (
    <section className={PANEL_CLASS} aria-labelledby="pemeriksaan-title">
      <PanelHeader id="pemeriksaan-title" title="Pemeriksaan" />

      <dl className="grid grid-cols-2 gap-[var(--space-4)] m-0 mt-[var(--space-4)]!">
        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Periode sebelumnya</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            {sebelumnya ? (
              <>
                <HasilPemeriksaan tone="netral">
                  {sebelumnya.label}
                </HasilPemeriksaan>
                {status ? (
                  <Badge color={status.tone} size="sm" type="color">
                    {status.label}
                  </Badge>
                ) : null}
              </>
            ) : (
              <HasilPemeriksaan tone="baik">Belum ada</HasilPemeriksaan>
            )}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Neraca saldo</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan tone={data.neraca.seimbang ? "baik" : "buruk"}>
              {teksHasilNeraca(data.neraca)}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">
            Dokumen setengah posting
          </dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>
            <HasilPemeriksaan
              tone={data.setengahPosting === 0 ? "baik" : "buruk"}
            >
              {teksHasilJumlah(
                data.setengahPosting,
                "Tidak ada",
                (jumlah) => `${jumlah} dokumen`,
              )}
            </HasilPemeriksaan>
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[color:var(--text-muted)] text-[length:var(--font-size-label)] font-semibold leading-[var(--line-height-label)]">Laporan periode ini</dt>
          <dd className={`mt-[var(--space-1)] mr-0 mb-0 ml-0 wrap-anywhere text-[color:var(--text-primary)] text-[length:var(--font-size-body-sm)] leading-[var(--line-height-body-sm)] ${VALUE_CLASS}`}>Tetap sama setelah ditutup</dd>
        </div>
      </dl>
    </section>
  );
}
