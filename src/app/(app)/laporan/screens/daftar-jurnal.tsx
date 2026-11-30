import { listBarisJurnal, susunDaftarJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { formatTanggal } from "@/lib/format/date";
import { formatRupiah } from "@/lib/format/money";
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
import { labelAkun, labelSumber, ReportFrame } from "./shared";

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
      const baris = await listBarisJurnal(supabase, {
        mulai: periode.mulai,
        selesai: periode.selesai,
      });
      if (!baris.ok) return <LaporanError teks={baris.message} />;

      const laporan = susunDaftarJurnal(baris.data);
      const rows: ReportRow[] = laporan.baris.map((item) => ({
        key: item.barisId,
        cells: [
          { text: formatTanggal(item.tanggal) },
          { text: labelSumber(item.sumberTipe, item.sumberNomor) },
          { text: item.sumberPemicu },
          { text: labelAkun(item.akunNomor, item.akunNama) },
          { text: formatRupiah(item.debitCents) },
          { text: formatRupiah(item.kreditCents) },
        ],
      }));

      return (
        <>
          <LaporanFilter
            action={RUTE.laporan["daftar-jurnal"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              { label: "Jumlah jurnal", nilai: String(laporan.jumlahJurnal) },
              { label: "Jumlah baris", nilai: String(laporan.baris.length) },
              {
                label: "Total debit",
                nilai: formatRupiah(laporan.totalDebitCents),
              },
              {
                label: "Total kredit",
                nilai: formatRupiah(laporan.totalKreditCents),
              },
            ]}
          />

          <section>
            <PageHeader
              breadcrumb={[{ label: "Laporan", accent: true }, "Daftar jurnal"]}
              title="Jurnal periode"
              description={`${periode.label} · setiap baris menunjuk jurnal sumbernya`}
              variant="page"
            />
            <ReportTable
              caption={`Daftar jurnal ${periode.label}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { id: "akun", header: "Akun" },
                { id: "debit", header: "Debit", align: "right" },
                { id: "kredit", header: "Kredit", align: "right" },
              ]}
              emptyMessage="Belum ada jurnal pada periode ini."
              rows={rows}
            />
          </section>
        </>
      );
    },
  });
}
