import { hitungNeraca, listBarisJurnal } from "@/core/ledger";
import type { Profile } from "@/lib/auth/types";
import { isoWaktuJakarta } from "@/lib/format/date";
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
import { labelAkun, ReportFrame } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

function rowsDari(
  items: readonly { akunId: string; nomor: string; nama: string; nilaiCents: string }[],
): ReportRow[] {
  return items.map((item) => ({
    key: item.akunId,
    cells: [
      { text: labelAkun(item.nomor, item.nama) },
      { text: formatRupiah(item.nilaiCents) },
    ],
  }));
}

export async function NeracaScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["neraca"],
    params,
    profile: profil,
    slug: "neraca",
    body: async ({ supabase, periode, opsi }) => {
      const mulaiTahun = isoWaktuJakarta(`${periode.tahun}-01-01T00:00:00`);
      const [kumulatif, tahunBerjalan] = await Promise.all([
        listBarisJurnal(supabase, { selesai: periode.selesai }),
        listBarisJurnal(supabase, {
          mulai: mulaiTahun,
          selesai: periode.selesai,
        }),
      ]);

      if (!kumulatif.ok) return <LaporanError teks={kumulatif.message} />;
      if (!tahunBerjalan.ok) {
        return <LaporanError teks={tahunBerjalan.message} />;
      }

      const laporan = hitungNeraca(kumulatif.data, tahunBerjalan.data);

      const rowsEkuitas = rowsDari(laporan.ekuitas);
      rowsEkuitas.push({
        key: "laba-tahun-berjalan",
        cells: [
          { text: "Laba tahun berjalan" },
          { text: formatRupiah(laporan.labaTahunBerjalanCents) },
        ],
      });

      return (
        <div className="flex flex-col gap-6">
          <LaporanFilter
            action={RUTE.laporan["neraca"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              {
                label: "Total aktiva",
                nilai: formatRupiah(laporan.totalAsetCents),
              },
              {
                label: "Total kewajiban",
                nilai: formatRupiah(laporan.totalKewajibanCents),
              },
              {
                label: "Total ekuitas",
                nilai: formatRupiah(laporan.totalEkuitasCents),
              },
              {
                label: laporan.seimbang ? "Status" : "Selisih",
                nilai: laporan.seimbang
                  ? "Seimbang"
                  : formatRupiah(laporan.selisihCents),
                bahaya: !laporan.seimbang,
              },
            ]}
          />

          {laporan.seimbang ? (
            <Notice variant="bordered">
              Aktiva sama dengan kewajiban ditambah ekuitas.
            </Notice>
          ) : (
            <Notice tone="danger" variant="bordered">
              Neraca tidak seimbang. Selisih {formatRupiah(laporan.selisihCents)}{" "}
              ditampilkan apa adanya; periksa jurnal sumber lewat jalur posting
              yang benar.
            </Notice>
          )}

          {laporan.belumDiklasifikasi.length > 0 ? (
            <Notice tone="danger" variant="bordered">
              Ada akun dengan peran di luar COA laporan. Akun tersebut
              ditampilkan terpisah agar selisih tidak tersembunyi.
            </Notice>
          ) : null}

          <section>
            <PageHeader
              title="Aktiva"
              description={`${periode.label} · kumulatif sampai akhir periode`}
              variant="section"
            />
            <ReportTable
              caption={`Aktiva ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { id: "nilai", header: "Nilai", align: "right" },
              ]}
              emptyMessage="Belum ada saldo aktiva."
              rows={rowsDari(laporan.aset)}
            />
          </section>

          <section>
            <PageHeader
              title="Kewajiban"
              description={periode.label}
              variant="section"
            />
            <ReportTable
              caption={`Kewajiban ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { id: "nilai", header: "Nilai", align: "right" },
              ]}
              emptyMessage="Belum ada saldo kewajiban."
              rows={rowsDari(laporan.kewajiban)}
            />
          </section>

          <section>
            <PageHeader
              title="Ekuitas"
              description="Termasuk laba tahun berjalan"
              variant="section"
            />
            <ReportTable
              caption={`Ekuitas ${periode.label}`}
              columns={[
                { id: "akun", header: "Akun" },
                { id: "nilai", header: "Nilai", align: "right" },
              ]}
              emptyMessage="Belum ada saldo ekuitas."
              rows={rowsEkuitas}
            />
          </section>

          {laporan.belumDiklasifikasi.length > 0 ? (
            <section>
              <PageHeader title="Akun belum diklasifikasi" variant="section" />
              <ReportTable
                caption="Akun yang belum diklasifikasi"
                columns={[
                  { id: "akun", header: "Akun" },
                  { id: "nilai", header: "Nilai", align: "right" },
                ]}
                emptyMessage="Tidak ada akun di luar klasifikasi."
                rows={rowsDari(laporan.belumDiklasifikasi)}
              />
            </section>
          ) : null}
        </div>
      );
    },
  });
}
