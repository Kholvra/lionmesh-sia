import {
  hitungBukuBesar,
  listAkunAktif,
  listBarisJurnal,
  saldoNetoCents,
} from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { Notice } from "@/components/ui/alert/notice";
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
  labelPemicu,
  labelSumber,
  parameterTunggal,
  ReportFrame,
  rupiahLaporan,
  rupiahMutasi,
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

      const rows: ReportRow[] = [
        ...(laporan.baris.length === 0 ? [] : [{
          key: "saldo-awal",
          cells: [
            { text: formatTanggal(periode.mulai) },
            { text: "Saldo awal" },
            { text: "—" },
            { text: "—" },
            { text: "—" },
            { text: rupiahLaporan(laporan.saldoAwalCents) },
          ],
        }]),
        ...laporan.baris.map((item) => ({
          key: item.barisId,
          cells: [
            { text: formatTanggal(item.tanggal) },
            { text: labelSumber(item.sumberTipe, item.sumberNomor) },
            { text: labelPemicu(item.sumberPemicu) },
            { text: rupiahMutasi(item.debitCents) },
            { text: rupiahMutasi(item.kreditCents) },
            { text: rupiahLaporan(item.saldoCents) },
          ],
        })),
      ];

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
                searchable: true,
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
                nilai: rupiahLaporan(laporan.saldoAwalCents),
              },
              {
                label: "Total debit",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: rupiahLaporan(laporan.totalKreditCents),
              },
              {
                label: "Saldo akhir",
                nilai: rupiahLaporan(laporan.saldoAkhirCents),
              },
            ]}
          />

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Buku besar akun ${laporan.akun.nomor} ${laporan.akun.nama}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { align: "right", id: "debit", header: "Debit" },
                { align: "right", id: "kredit", header: "Kredit" },
                { align: "right", id: "saldo", header: "Saldo" },
              ]}
              description={`${periode.label} · ${laporan.baris.length} baris`}
              emptyMessage="Belum ada jurnal untuk akun ini pada periode terpilih."
              rows={rows}
              title={`Buku besar ${laporan.akun.nomor} · ${laporan.akun.nama}`}
            />
          </section>
        </>
      );
    },
  });
}
