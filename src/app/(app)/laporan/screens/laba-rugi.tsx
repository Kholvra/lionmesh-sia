import { hitungLabaRugi, listBarisJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { Ringkasan } from "@/components/ui/metric-card";
import { LaporanFilter } from "../components/laporan-filter";
import {
  LaporanError,
  ReportTable,
  type ReportRow,
} from "../components/report-table";
import { RUTE } from "../daftar-laporan";
import type { LaporanParams } from "../screen";
import { labelAkun, ReportFrame, rupiahLaporan } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function LabaRugiScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["laba-rugi"],
    params,
    profile: profil,
    slug: "laba-rugi",
    body: async ({ supabase, periode, opsi }) => {
      const baris = await listBarisJurnal(supabase, {
        mulai: periode.mulai,
        selesai: periode.selesai,
      });
      if (!baris.ok) return <LaporanError teks={baris.message} />;

      const laporan = hitungLabaRugi(baris.data);
      const rowsPendapatan: ReportRow[] = laporan.pendapatan.map((item) => ({
        key: item.akunId,
        cells: [
          { text: labelAkun(item.nomor, item.nama) },
          { text: rupiahLaporan(item.nilaiCents) },
        ],
      }));
      const rowsBeban: ReportRow[] = laporan.beban.map((item) => ({
        key: item.akunId,
        cells: [
          { text: labelAkun(item.nomor, item.nama) },
          { text: rupiahLaporan(item.nilaiCents) },
        ],
      }));

      return (
        <div className="flex flex-col gap-6">
          <LaporanFilter
            action={RUTE.laporan["laba-rugi"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              {
                label: "Total pendapatan",
                nilai: rupiahLaporan(laporan.totalPendapatanCents),
              },
              {
                label: "Total beban",
                nilai: rupiahLaporan(laporan.totalBebanCents),
              },
              {
                label: "Laba bersih",
                nilai: rupiahLaporan(laporan.labaBersihCents),
                bahaya: BigInt(laporan.labaBersihCents) < BigInt(0),
              },
            ]}
          />

          <section>
            <ReportTable
              caption={`Pendapatan ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { align: "right", id: "nilai", header: "Nilai" },
              ]}
              description={`${periode.label} · akun peran penjualan`}
              emptyMessage="Belum ada pendapatan pada periode ini."
              rows={rowsPendapatan}
              title="Pendapatan"
            />
          </section>

          <section>
            <ReportTable
              caption={`Beban ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { align: "right", id: "nilai", header: "Nilai" },
              ]}
              description="HPP, tenaga kerja langsung, overhead pabrik, dan beban gaji administrasi"
              emptyMessage="Belum ada beban pada periode ini."
              rows={rowsBeban}
              title="Beban"
            />
          </section>
        </div>
      );
    },
  });
}
