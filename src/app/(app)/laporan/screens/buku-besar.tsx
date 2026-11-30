import {
  hitungBukuBesar,
  listAkunAktif,
  listBarisJurnal,
  saldoNetoCents,
} from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { formatRupiah } from "@/lib/format/money";
import { Notice } from "@/components/ui/alert/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Ringkasan } from "@/components/ui/metric-card";
import { LaporanFilter } from "../components/laporan-filter";
import {
  LaporanError,
  ReportTable,
  type ReportRow,
} from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import {
  labelAkun,
  labelSumber,
  parameterTunggal,
  ReportFrame,
} from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function BukuBesarScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["buku-besar"],
    params,
    profile: profil,
    slug: "buku-besar",
    body: async ({ supabase, periode, opsi }) => {
      const akun = await listAkunAktif(supabase);
      if (!akun.ok) return <LaporanError teks={akun.message} />;

      if (akun.data.length === 0) {
        return (
          <>
            <LaporanFilter
              action={RUTE.laporan["buku-besar"]}
              periodeOptions={opsi}
              periodeValue={periode.kunci}
            />
            <Notice variant="bordered">
              Belum ada akun aktif. Laporan tidak dapat disusun.
            </Notice>
          </>
        );
      }

      const akunDipilih =
        akun.data.find((item) => item.id === parameterTunggal(params.akun)) ??
        akun.data[0];

      const [barisPeriode, barisSebelum] = await Promise.all([
        listBarisJurnal(supabase, {
          mulai: periode.mulai,
          selesai: periode.selesai,
          akunId: akunDipilih.id,
        }),
        listBarisJurnal(supabase, {
          selesai: periode.mulai,
          akunId: akunDipilih.id,
        }),
      ]);

      if (!barisPeriode.ok) return <LaporanError teks={barisPeriode.message} />;
      if (!barisSebelum.ok) return <LaporanError teks={barisSebelum.message} />;

      const laporan = hitungBukuBesar(
        barisPeriode.data,
        akunDipilih,
        saldoNetoCents(barisSebelum.data),
      );

      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.barisId,
        cells: [
          { text: formatTanggal(item.tanggal) },
          { text: labelSumber(item.sumberTipe, item.sumberNomor) },
          { text: item.sumberPemicu },
          { text: formatRupiah(item.debitCents) },
          { text: formatRupiah(item.kreditCents) },
          { text: formatRupiah(item.saldoCents) },
        ],
      }));

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["buku-besar"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
            selects={[
              {
                name: "akun",
                label: "Akun",
                value: akunDipilih.id,
                options: akun.data.map((item) => ({
                  value: item.id,
                  label: labelAkun(item.nomor, item.nama),
                })),
              },
            ]}
          />

          <Ringkasan
            items={[
              {
                label: "Saldo awal",
                nilai: formatRupiah(laporan.saldoAwalCents),
              },
              {
                label: "Total debit",
                nilai: formatRupiah(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: formatRupiah(laporan.totalKreditCents),
              },
              {
                label: "Saldo akhir",
                nilai: formatRupiah(laporan.saldoAkhirCents),
              },
            ]}
          />

          <section>
            <PageHeader
              breadcrumb={[{ label: "Laporan", accent: true }, "Buku besar"]}
              title={`Buku besar ${laporan.akun.nomor} · ${laporan.akun.nama}`}
              description={`${periode.label} · ${laporan.baris.length} baris`}
              variant="page"
            />
            <ReportTable
              caption={`Buku besar akun ${laporan.akun.nomor} ${laporan.akun.nama}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { id: "debit", header: "Debit", align: "right" },
                { id: "kredit", header: "Kredit", align: "right" },
                { id: "saldo", header: "Saldo", align: "right" },
              ]}
              emptyMessage="Belum ada jurnal untuk akun ini pada periode terpilih."
              rows={rows}
            />
          </section>
        </>
      );
    },
  });
}
