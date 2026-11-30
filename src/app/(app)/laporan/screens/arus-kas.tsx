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
import { labelSumber, ReportFrame } from "./shared";

interface Props {
  profil: Profile;
  params: LaporanParams;
}

export async function ArusKasScreen({ profil, params }: Props) {
  return ReportFrame({
    action: RUTE.laporan["arus-kas"],
    params,
    profile: profil,
    slug: "arus-kas",
    body: async ({ supabase, periode, opsi }) => {
      const akun = await listAkunAktif(supabase);
      if (!akun.ok) return <LaporanError teks={akun.message} />;

      const akunKas = akun.data.filter((item) => item.peran === "kas_bank");
      if (akunKas.length === 0) {
        return (
          <>
            <LaporanFilter
              action={RUTE.laporan["arus-kas"]}
              periodeOptions={opsi}
              periodeValue={periode.kunci}
            />
            <Notice variant="bordered">
              Akun dengan peran kas dan bank belum tersedia di COA. Arus kas
              tidak dapat disusun.
            </Notice>
          </>
        );
      }

      const [barisPeriode, barisSebelum] = await Promise.all([
        listBarisJurnal(supabase, {
          mulai: periode.mulai,
          selesai: periode.selesai,
          akunIds: akunKas.map((item) => item.id),
        }),
        listBarisJurnal(supabase, {
          selesai: periode.mulai,
          akunIds: akunKas.map((item) => item.id),
        }),
      ]);

      if (!barisPeriode.ok) {
        return <LaporanError teks={barisPeriode.message} />;
      }
      if (!barisSebelum.ok) {
        return <LaporanError teks={barisSebelum.message} />;
      }

      const bagian = akunKas.map((item) =>
        hitungBukuBesar(
          barisPeriode.data.filter((baris) => baris.akunId === item.id),
          item,
          saldoNetoCents(
            barisSebelum.data.filter((baris) => baris.akunId === item.id),
          ),
        ),
      );
      const jumlah = (
        kunci: "saldoAwalCents" | "totalDebitCents" | "totalKreditCents" | "saldoAkhirCents",
      ) => bagian.reduce((total, item) => total + BigInt(item[kunci]), BigInt(0)).toString();
      const laporan = {
        akun: akunKas[0],
        saldoAwalCents: jumlah("saldoAwalCents"),
        baris: bagian
          .flatMap((item) => item.baris)
          .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.barisId.localeCompare(b.barisId)),
        totalDebitCents: jumlah("totalDebitCents"),
        totalKreditCents: jumlah("totalKreditCents"),
        saldoAkhirCents: jumlah("saldoAkhirCents"),
      };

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
            action={RUTE.laporan["arus-kas"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              {
                label: "Saldo awal",
                nilai: formatRupiah(laporan.saldoAwalCents),
              },
              {
                label: "Kas masuk",
                nilai: formatRupiah(laporan.totalDebitCents),
              },
              {
                label: "Kas keluar",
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
              breadcrumb={[{ label: "Laporan", accent: true }, "Arus kas"]}
              title={`Arus kas ${laporan.akun.nomor} · ${laporan.akun.nama}`}
              description={`${periode.label} · ${laporan.baris.length} baris jurnal`}
              variant="page"
            />
            <ReportTable
              caption={`Arus kas ${periode.label}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { id: "masuk", header: "Kas masuk", align: "right" },
                { id: "keluar", header: "Kas keluar", align: "right" },
                { id: "saldo", header: "Saldo", align: "right" },
              ]}
              emptyMessage="Belum ada mutasi kas dan bank pada periode ini."
              rows={rows}
            />
          </section>
        </>
      );
    },
  });
}
