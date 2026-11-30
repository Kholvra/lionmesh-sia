import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  FormField,
  Input,
  NoPermissionState,
  Notice,
  PageHeader,
  Ringkasan,
  Table,
  TableCard,
} from "@/components/ui";
import { cekIzin, MATRIKS_IZIN } from "@/lib/auth/permissions";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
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
    <div className="grid gap-[var(--space-6)]">
      <PageHeader
        actions={
          <LaporanNav
            active="kas"
            canViewKas={canViewKas}
            canViewPiutang={canViewPiutang}
          />
        }
        breadcrumb={["Siklus Pendapatan", "Laporan", "Penerimaan Kas"]}
        description="Total penerimaan kas/bank per bulan bersumber langsung dari debit buku besar akun kas/bank."
        title="Laporan Penerimaan Kas"
      />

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
          <Input
            defaultValue={selectedPeriode}
            id="periode-kas"
            max={todayIso.slice(0, 7)}
            name="periode"
            type="month"
          />
        </FormField>
        <Button type="submit">Tampilkan</Button>
      </form>

      {validationError ? (
        <Notice nada="bahaya" title="Periode tidak valid">
          {validationError}
        </Notice>
      ) : data && data.rows.length === 0 ? (
        <EmptyState
          actionHref="/pendapatan/laporan/kas"
          actionLabel="Lihat periode berjalan"
          judul="Belum ada penerimaan kas"
          teks="Tidak ada transaksi kas atau bank pada periode ini."
          variant="compact"
        />
      ) : data ? (
        <>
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

          <TableCard.Root>
            <TableCard.Header title="Rincian Mutasi Debit Kas / Bank" />
            <Table aria-label="Rincian mutasi debit kas dan bank" size="sm">
              <Table.Header>
                <Table.Head id="tanggal" label="Tanggal" />
                <Table.Head id="sumber" label="Sumber" />
                <Table.Head id="dokumen" label="Nomor Dokumen" />
                <Table.Head id="akun" label="Akun" />
                <Table.Head align="right" id="nominal" label="Nominal Debit" />
              </Table.Header>
              <Table.Body>
                {data.rows.map((row) => (
                  <Table.Row
                    id={`${row.jurnalId}-${row.sumberNomor}`}
                    key={`${row.jurnalId}-${row.sumberNomor}`}
                  >
                    <Table.Cell>{formatTanggal(row.tanggal)}</Table.Cell>
                    <Table.Cell>{labelSumber(row.sumberTipe)}</Table.Cell>
                    <Table.Cell>
                      <Link
                        className="font-semibold text-[color:var(--text-link)] no-underline hover:underline"
                        href={`/pendapatan/jurnal/${row.jurnalId}`}
                      >
                        {row.sumberNomor}
                      </Link>
                    </Table.Cell>
                    <Table.Cell>
                      {row.akunNomor} — {row.akunNama}
                    </Table.Cell>
                    <Table.Cell align="right" className="font-semibold tabular-nums">
                      {formatUang(row.nominalDebit)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </TableCard.Root>
        </>
      ) : null}
    </div>
  );
}
