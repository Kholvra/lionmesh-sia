import {
  listAkunAktif,
  listBarisJurnal,
  susunDaftarJurnal,
} from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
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
  hrefJurnal,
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

export async function DaftarJurnalScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["daftar-jurnal"],
    params,
    profile: profil,
    slug: "daftar-jurnal",
    body: async ({ supabase, periode, opsi }) => {
      const akun = await listAkunAktif(supabase);
      if (!akun.ok) return <LaporanError teks={akun.message} />;

      const akunDipilih = akun.data.find(
        (item) => item.id === parameterTunggal(params.akun),
      );

      const baris = await listBarisJurnal(supabase, {
        mulai: periode.mulai,
        selesai: periode.selesai,
        akunId: akunDipilih?.id,
      });
      if (!baris.ok) return <LaporanError teks={baris.message} />;

      const laporan = susunDaftarJurnal(baris.data);

      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.barisId,
        cells: [
          { text: formatTanggal(item.tanggal) },
          {
            text: labelSumber(item.sumberTipe, item.sumberNomor),
            href: hrefJurnal(item.jurnalId, item.sumberTipe) ?? undefined,
          },
          { text: labelPemicu(item.sumberPemicu) },
          { text: labelAkun(item.akunNomor, item.akunNama) },
          { text: rupiahMutasi(item.debitCents) },
          { text: rupiahMutasi(item.kreditCents) },
        ],
      }));

      const akunTersaring = akunDipilih
        ? ` · akun ${labelAkun(akunDipilih.nomor, akunDipilih.nama)}`
        : "";

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["daftar-jurnal"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
            selects={[
              {
                name: "akun",
                label: "Akun",
                searchable: true,
                value: akunDipilih?.id ?? "",
                options: [
                  { value: "", label: "Semua akun" },
                  ...akun.data.map((item) => ({
                    value: item.id,
                    label: labelAkun(item.nomor, item.nama),
                  })),
                ],
              },
            ]}
          />

          <Ringkasan
            items={[
              { label: "Jumlah jurnal", nilai: String(laporan.jumlahJurnal) },
              { label: "Jumlah baris", nilai: String(laporan.baris.length) },
              {
                label: "Total debit",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: rupiahLaporan(laporan.totalKreditCents),
              },
            ]}
          />

          <section className="mt-[var(--space-6)]">
            <ReportTable
              caption={`Daftar jurnal ${periode.label}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { id: "akun", header: "Akun" },
                { align: "right", id: "debit", header: "Debit" },
                { align: "right", id: "kredit", header: "Kredit" },
              ]}
              description={`${periode.label}${akunTersaring} · setiap baris menunjuk jurnal sumbernya`}
              emptyMessage="Belum ada jurnal pada periode ini."
              rows={rows}
              title="Jurnal periode"
            />
          </section>
        </>
      );
    },
  });
}
