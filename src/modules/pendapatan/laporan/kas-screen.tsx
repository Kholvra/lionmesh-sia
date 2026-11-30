import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  FormField,
  NoPermissionState,
  Notice,
  PageHeader,
  Ringkasan,
} from "@/components/ui";
import {
  TableBody,
  TableCardHeader,
  TableCardRoot,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRoot,
  TableRow,
} from "@/components/ui/table";
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { PeriodeBulanFilter } from "@/modules/pendapatan/shared/periode-bulan-filter";
import { validasiPeriodeBulan } from "./calc";
import { LaporanNav } from "./components/laporan-nav";
import { formatUang, labelSumber } from "./format";
import { getLaporanKas } from "./queries";

type KasScreenProps = {
  profile: Profile;
  periode?: string;
};

export async function KasScreen({ profile, periode }: KasScreenProps) {
  const canViewPiutang = cekIzin(profile.peran, "lihat_piutang");
  const canViewKas = cekIzin(profile.peran, "lihat_laporan_kas");

  if (!canViewKas) {
    const peran = MATRIKS_IZIN.lihat_laporan_kas.join(", ");
    return (
      <NoPermissionState
        judul="Laporan penerimaan kas tidak tersedia"
        requiredRole={peran}
        teks={`Anda tidak berwenang melihat laporan penerimaan kas. Peran yang diizinkan: ${peran}. Hubungi administrator bila memerlukan akses.`}
      />
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const selectedPeriode = periode ?? todayIso.slice(0, 7);
  const validationError = validasiPeriodeBulan(selectedPeriode, todayIso);

  const data = validationError ? null : await getLaporanKas(selectedPeriode);

  return (
    <section
      aria-label="Laporan Penerimaan Kas"
      className="w-full max-w-[var(--layout-content-max)] mx-auto"
    >
      <PageHeader
        description="Total penerimaan kas/bank per bulan bersumber langsung dari debit buku besar akun kas/bank."
        title="Laporan Penerimaan Kas"
      />

      <div className="grid gap-[var(--space-4)]">
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-4)]">
          <form
            action="/pendapatan/laporan/kas"
            className="flex flex-wrap items-end gap-[var(--space-3)]"
            method="GET"
          >
            <FormField
              id="periode-kas"
              label="Periode (Bulan)"
              name="periode"
            >
              <PeriodeBulanFilter
                defaultValue={selectedPeriode}
                id="periode-kas"
                key={`periode-${selectedPeriode}`}
                maxYear={Number(todayIso.slice(0, 4))}
                name="periode"
              />
            </FormField>
            <Button type="submit" variant="outline">
              Tampilkan
            </Button>
          </form>

          <LaporanNav
            active="kas"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        </div>

        {validationError ? (
          <Notice nada="bahaya" title="Periode tidak valid">
            {validationError}
          </Notice>
        ) : data ? (
          <div className="grid gap-[var(--space-6)]">
            <Ringkasan
              items={[
                { label: "Periode", nilai: data.periode },
                {
                  label: "Total debit kas / bank",
                  nilai: formatUang(data.totalPenerimaanKas),
                },
                {
                  label: "Jumlah transaksi",
                  nilai: <span className="tabular-nums">{data.rows.length}</span>,
                },
              ]}
            />

            <TableCardRoot size="sm">
              <TableCardHeader title="Rincian Mutasi Debit Kas / Bank" />
              <TableRoot aria-label="Rincian mutasi debit kas dan bank">
                <TableHeader>
                  <TableHead id="tanggal" label="Tanggal" />
                  <TableHead id="sumber" label="Sumber" />
                  <TableHead id="dokumen" label="Nomor Dokumen" />
                  <TableHead id="akun" label="Akun" />
                  <TableHead id="nominal" label="Nominal Debit" />
                </TableHeader>
                <TableBody>
                  {data.rows.length === 0 ? (
                    <TableEmptyState
                      colSpan={5}
                      message="Tidak ada transaksi kas atau bank pada periode ini."
                    />
                  ) : (
                    data.rows.map((row) => (
                      <TableRow
                        id={`${row.jurnalId}-${row.sumberNomor}`}
                        key={`${row.jurnalId}-${row.sumberNomor}`}
                      >
                        <TableCell className="whitespace-nowrap">
                          {formatTanggal(row.tanggal)}
                        </TableCell>
                        <TableCell>{labelSumber(row.sumberTipe)}</TableCell>
                        <TableCell>
                          <Link
                            className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                            href={`/pendapatan/jurnal/${row.jurnalId}`}
                          >
                            {row.sumberNomor}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {row.akunNomor} — {row.akunNama}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-semibold tabular-nums">
                          {formatUang(row.nominalDebit)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </TableRoot>
            </TableCardRoot>
          </div>
        ) : null}
      </div>
    </section>
  );
}
