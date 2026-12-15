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
  hrefJurnal,
  labelPemicu,
  labelSumber,
  ReportFrame,
  rupiahLaporan,
  rupiahMutasi,
} from "./shared";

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
      const saldoAwalCents = jumlah("saldoAwalCents");
      const gabungan = bagian
        .flatMap((item) => item.baris)
        // Each account list is already in core ledger order; a stable sort by
        // date merges them without inventing a second comparator.
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      let saldoBerjalan = BigInt(saldoAwalCents);
      const barisGabungan = gabungan.map((item) => {
        saldoBerjalan += BigInt(item.debitCents) - BigInt(item.kreditCents);
        return { ...item, saldoCents: saldoBerjalan.toString() };
      });
      const laporan = {
        akun: akunKas[0],
        saldoAwalCents,
        baris: barisGabungan,
        totalDebitCents: jumlah("totalDebitCents"),
        totalKreditCents: jumlah("totalKreditCents"),
        saldoAkhirCents: jumlah("saldoAkhirCents"),
      };

      const rows: ReportRow[] = [
        ...(laporan.baris.length === 0 ? [] : [{
          key: "saldo-awal",
          cells: [
            { text: `${formatTanggal(periode.mulai)} · Saldo awal` },
            { text: "—" },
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
            {
              text: labelSumber(item.sumberTipe, item.sumberNomor),
              href: hrefJurnal(item.jurnalId, item.sumberTipe) ?? undefined,
            },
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
            action={RUTE.laporan["arus-kas"]}
            periodeOptions={opsi}
            periodeValue={periode.kunci}
          />

          <Ringkasan
            items={[
              {
                label: "Saldo awal",
                nilai: rupiahLaporan(laporan.saldoAwalCents),
              },
              {
                label: "Kas masuk",
                nilai: rupiahLaporan(laporan.totalDebitCents),
              },
              {
                label: "Kas keluar",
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
              caption={`Arus kas ${periode.label}`}
              columns={[
                { id: "tanggal", header: "Tanggal" },
                { id: "sumber", header: "Sumber" },
                { id: "pemicu", header: "Pemicu" },
                { align: "right", id: "masuk", header: "Kas masuk" },
                { align: "right", id: "keluar", header: "Kas keluar" },
                { align: "right", id: "saldo", header: "Saldo" },
              ]}
              description={`${periode.label} · ${laporan.baris.length} baris jurnal`}
              emptyMessage="Belum ada mutasi kas dan bank pada periode ini."
              rows={rows}
              title={`Mutasi ${laporan.akun.nomor} · ${laporan.akun.nama}`}
            />
          </section>
        </>
      );
    },
  });
}
